export type GenRole = { id: string; name: string; headcount: number }
export type GenSlot = { roleId: string; memberId: string; serviceDate: string }
export type GenInput = {
  /** Tanggal ibadah yang disusun (satu bulan). */
  dates: string[]
  roles: GenRole[]
  /** Anggota tim per peran. */
  pool: Record<string, string[]>
  /** Jadwal yang sudah ada (tidak diubah, tetap dihitung). */
  existing: GenSlot[]
  /** Tanggal → anggota yang berhalangan. */
  blocked: Record<string, string[]>
  /** Terakhir bertugas sebelum bulan ini (untuk rotasi). */
  lastServed: Record<string, string>
  /** Batas bertugas per orang dalam rentang `dates`. */
  maxPerMonth: number
}
export type GenResult = {
  picks: GenSlot[]
  unfilled: { roleId: string; serviceDate: string; missing: number }[]
}

/**
 * Isi slot kosong secara adil: yang paling sedikit bertugas bulan ini dan paling lama tidak bertugas didahulukan.
 * Menghormati tanggal berhalangan, batas per bulan, dan satu orang hanya satu peran per hari. Hasil deterministik.
 */
export function generateRoster(input: GenInput): GenResult {
  const { roles, pool, blocked, maxPerMonth } = input
  const dates = [...input.dates].sort()
  const inRange = new Set(dates)
  const count = new Map<string, number>()
  const last = new Map(Object.entries(input.lastServed))
  const byDate = new Map<string, GenSlot[]>(dates.map((d) => [d, []]))
  for (const e of input.existing) {
    if (!inRange.has(e.serviceDate)) continue
    byDate.get(e.serviceDate)!.push(e)
    count.set(e.memberId, (count.get(e.memberId) ?? 0) + 1)
    if ((last.get(e.memberId) ?? '') < e.serviceDate) last.set(e.memberId, e.serviceDate)
  }

  const picks: GenSlot[] = []
  const unfilled: GenResult['unfilled'] = []
  for (const date of dates) {
    const today = byDate.get(date)!
    const busy = new Set(today.map((s) => s.memberId))
    const off = new Set(blocked[date] ?? [])
    const eligible = (roleId: string) =>
      (pool[roleId] ?? []).filter(
        (m) => !busy.has(m) && !off.has(m) && (count.get(m) ?? 0) < maxPerMonth,
      )
    // Peran dengan calon paling sedikit dahulu agar tidak kehabisan orang.
    const order = [...roles].sort(
      (a, b) => eligible(a.id).length - eligible(b.id).length || a.name.localeCompare(b.name),
    )
    for (const role of order) {
      let missing = role.headcount - today.filter((s) => s.roleId === role.id).length
      while (missing > 0) {
        const [pick] = eligible(role.id).sort(
          (a, b) =>
            (count.get(a) ?? 0) - (count.get(b) ?? 0) ||
            (last.get(a) ?? '').localeCompare(last.get(b) ?? '') ||
            a.localeCompare(b),
        )
        if (!pick) break
        const slot = { roleId: role.id, memberId: pick, serviceDate: date }
        picks.push(slot)
        today.push(slot)
        busy.add(pick)
        count.set(pick, (count.get(pick) ?? 0) + 1)
        last.set(pick, date)
        missing--
      }
      if (missing > 0) unfilled.push({ roleId: role.id, serviceDate: date, missing })
    }
  }
  return { picks, unfilled }
}
