import { consentedMemberIds } from '@/lib/data/family'
import { getMember } from '@/lib/data/members'
import { listAssignments, listRoles } from '@/lib/data/ministry'
import { publicName, type AssignmentStatus } from '@/lib/ministry/schema'

export type RosterPerson = {
  memberId: string
  fullName: string
  status: AssignmentStatus
  /** Boleh tampil publik: aktif, belum menolak/ditukar, dan punya persetujuan "warta". */
  visible: boolean
  displayName: string
}
export type RosterRole = { roleName: string; people: RosterPerson[] }

/** Susunan petugas satu tanggal, termasuk yang belum boleh tampil publik (untuk pengurus). */
export async function rosterOverview(branchId: string, date: string): Promise<RosterRole[]> {
  const [roles, assigned] = await Promise.all([
    listRoles(branchId),
    listAssignments(branchId, date),
  ])
  const live = assigned.filter((a) => a.status !== 'swapped')
  const ids = [...new Set(live.map((a) => a.memberId))]
  const [consented, rows] = await Promise.all([
    consentedMemberIds(ids, 'warta'),
    Promise.all(ids.map((id) => getMember(branchId, id))),
  ])
  const byId = new Map(rows.filter((m) => m !== null).map((m) => [m.id, m]))
  const out: RosterRole[] = []
  for (const role of roles) {
    const people: RosterPerson[] = []
    for (const a of live.filter((x) => x.roleId === role.id)) {
      const m = byId.get(a.memberId)
      if (!m) continue
      people.push({
        memberId: m.id,
        fullName: m.fullName,
        status: a.status,
        displayName: publicName(m.fullName, m.nickname),
        visible: a.status !== 'declined' && !m.archive && !m.anonymizedAt && consented.has(m.id),
      })
    }
    people.sort(
      (x, y) => x.displayName.localeCompare(y.displayName) || x.memberId.localeCompare(y.memberId),
    )
    if (people.length > 0) out.push({ roleName: role.name, people })
  }
  return out
}

export type PublicRoster = { roleName: string; names: string[] }[]

/**
 * Petugas untuk halaman/teks publik: hanya yang berizin (persetujuan "warta" aktif; anak hanya dengan persetujuan
 * wali) dan hanya nama tampilan. Diambil langsung tiap permintaan, tidak pernah masuk cache bersama, supaya
 * penarikan persetujuan berlaku seketika.
 */
export async function publicRoster(branchId: string, date: string): Promise<PublicRoster> {
  return (await rosterOverview(branchId, date))
    .map((r) => ({
      roleName: r.roleName,
      names: r.people.filter((p) => p.visible).map((p) => p.displayName),
    }))
    .filter((r) => r.names.length > 0)
}
