import { createMember, getMember, listAllMembers } from '@/lib/data/members'
import { type ImportRow, memberKey } from '@/lib/members/import'

export type ImportReport = {
  total: number
  created: number
  duplicates: { line: number }[]
  errors: { line: number; messages: string[] }[]
}

/**
 * Impor massal ke satu cabang. `dryRun` hanya memeriksa. Duplikat (nama + tanggal lahir yang sama, di basis data
 * maupun di berkas) dilewati, bukan ditimpa. Baris dengan nama rumah tangga yang sama berbagi satu rumah tangga;
 * nama yang sudah ada di cabang dipakai ulang. Pemanggil wajib sudah memeriksa `member.write`.
 */
export async function importMembers(
  branchId: string,
  rows: ImportRow[],
  dryRun: boolean,
): Promise<ImportReport> {
  const existing = await listAllMembers(branchId, 'all')
  const seen = new Set(existing.map(memberKey))
  const households = new Map<string, string>()
  for (const m of existing)
    if (m.household) households.set(m.household.name.trim().toLowerCase(), m.household.id)

  const report: ImportReport = { total: rows.length, created: 0, duplicates: [], errors: [] }
  for (const row of rows) {
    if ('errors' in row) {
      report.errors.push({ line: row.line, messages: row.errors })
      continue
    }
    const key = memberKey(row.input)
    if (seen.has(key)) {
      report.duplicates.push({ line: row.line })
      continue
    }
    seen.add(key)
    const hh = row.input.household
    const hhKey = hh.mode === 'new' ? hh.name.trim().toLowerCase() : null
    const knownId = hhKey ? households.get(hhKey) : undefined
    if (dryRun) {
      if (hhKey && !knownId) households.set(hhKey, 'dry')
      report.created++
      continue
    }
    const input = knownId
      ? { ...row.input, household: { mode: 'existing' as const, id: knownId } }
      : row.input
    const result = await createMember(branchId, input)
    if (!result.ok) {
      report.errors.push({ line: row.line, messages: ['rumah tangga tidak dapat dipakai'] })
      continue
    }
    report.created++
    if (hhKey && !knownId) {
      const created = await getMember(branchId, result.id)
      if (created?.household) households.set(hhKey, created.household.id)
    }
  }
  return report
}
