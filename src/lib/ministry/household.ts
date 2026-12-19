export type ClashAssignment = { memberId: string; serviceDate: string; status: string }
export type HouseholdClash = { serviceDate: string; householdId: string; memberIds: string[] }

/**
 * Peringatan (D-72), bukan penolakan: anggota satu rumah tangga yang bertugas di hari yang sama (peran apa pun).
 * Penugasan yang sudah digantikan (`swapped`) tidak dihitung. Hasil diurutkan tanggal lalu rumah tangga.
 */
export function householdClashes(
  assignments: ClashAssignment[],
  householdOf: ReadonlyMap<string, string>,
): HouseholdClash[] {
  const groups = new Map<string, { serviceDate: string; householdId: string; ids: Set<string> }>()
  for (const a of assignments) {
    if (a.status === 'swapped') continue
    const householdId = householdOf.get(a.memberId)
    if (!householdId) continue
    const key = `${a.serviceDate}|${householdId}`
    const g = groups.get(key) ?? { serviceDate: a.serviceDate, householdId, ids: new Set<string>() }
    g.ids.add(a.memberId)
    groups.set(key, g)
  }
  return [...groups.values()]
    .filter((g) => g.ids.size > 1)
    .sort(
      (a, b) =>
        a.serviceDate.localeCompare(b.serviceDate) || a.householdId.localeCompare(b.householdId),
    )
    .map((g) => ({
      serviceDate: g.serviceDate,
      householdId: g.householdId,
      memberIds: [...g.ids].sort(),
    }))
}

/** Anggota lain di hari itu yang serumah dengan `memberId` (untuk memperingatkan sebelum menugaskan). */
export function householdMatesOnDay(
  memberId: string,
  dayAssignments: ClashAssignment[],
  householdOf: ReadonlyMap<string, string>,
): string[] {
  const household = householdOf.get(memberId)
  if (!household) return []
  const mates = new Set<string>()
  for (const a of dayAssignments)
    if (
      a.status !== 'swapped' &&
      a.memberId !== memberId &&
      householdOf.get(a.memberId) === household
    )
      mates.add(a.memberId)
  return [...mates].sort()
}

/** Awal dan akhir bulan `YYYY-MM` sebagai `YYYY-MM-DD`. */
export function monthBounds(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y!, m!, 0)).getUTCDate()
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` }
}
