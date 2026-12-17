import type { MonthReport } from './report'

export type BranchReport = { branchId: string; name: string; closed: boolean; report: MonthReport }
export type Consolidated = {
  opening: number
  closing: number
  masuk: number
  keluar: number
  byCategory: Record<'masuk' | 'keluar', { name: string; total: number }[]>
}

/** Gabungkan laporan per cabang. Kategori disatukan menurut nama (tanpa beda huruf besar/kecil) per jenis. */
export function consolidate(rows: BranchReport[]): Consolidated {
  const sum = (f: (r: MonthReport) => number) => rows.reduce((s, b) => s + f(b.report), 0)
  const merge = (kind: 'masuk' | 'keluar') => {
    const m = new Map<string, { name: string; total: number }>()
    for (const b of rows)
      for (const c of b.report.byCategory[kind]) {
        const key = c.name.trim().toLowerCase()
        const cur = m.get(key)
        if (cur) cur.total += c.total
        else m.set(key, { name: c.name, total: c.total })
      }
    return [...m.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
  }
  return {
    opening: sum((r) => r.opening),
    closing: sum((r) => r.closing),
    masuk: sum((r) => r.masuk),
    keluar: sum((r) => r.keluar),
    byCategory: { masuk: merge('masuk'), keluar: merge('keluar') },
  }
}
