import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import type { AssignmentStatus, RoleInput } from '@/lib/ministry/schema'

export type Role = { id: string; name: string; headcount: number }
export type Assignment = {
  id: string
  roleId: string
  memberId: string
  serviceDate: string
  status: AssignmentStatus
}

// Mode mock: di memori, per cabang.
type MockRole = Role & { branchId: string }
type MockAssignment = Assignment & { branchId: string }
const roles: MockRole[] = []
const pool: { roleId: string; memberId: string }[] = []
const assignments: MockAssignment[] = []
type MockSwap = { id: string; assignmentId: string; status: 'open' | 'approved' | 'rejected' }
const swaps: MockSwap[] = []

/** Hanya untuk tes. */
export function resetMockMinistry() {
  roles.length = 0
  pool.length = 0
  assignments.length = 0
  swaps.length = 0
}

const isMock = () => getEnv().USE_MOCK_DATA
const dateText = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v))
const toRole = (r: Record<string, unknown>): Role => ({
  id: String(r.id),
  name: String(r.name),
  headcount: Number(r.headcount),
})
const toAssignment = (r: Record<string, unknown>): Assignment => ({
  id: String(r.id),
  roleId: String(r.role_id),
  memberId: String(r.member_id),
  serviceDate: dateText(r.service_date),
  status: String(r.status) as AssignmentStatus,
})
const ownsRole = async (branchId: string, roleId: string): Promise<boolean> => {
  if (isMock()) return roles.some((r) => r.id === roleId && r.branchId === branchId)
  const r = await getPool().query('SELECT 1 FROM ministry_roles WHERE id = $1 AND branch_id = $2', [
    roleId,
    branchId,
  ])
  return r.rows.length > 0
}

/** Peran cabang, urut nama. Pemanggil wajib memeriksa `schedule.manage`. */
export async function listRoles(branchId: string): Promise<Role[]> {
  if (isMock())
    return roles
      .filter((r) => r.branchId === branchId)
      .map(({ id, name, headcount }) => ({ id, name, headcount }))
      .sort((a, b) => a.name.localeCompare(b.name))
  const r = await getPool().query(
    'SELECT id, name, headcount FROM ministry_roles WHERE branch_id = $1 ORDER BY lower(name), id',
    [branchId],
  )
  return r.rows.map(toRole)
}

export async function createRole(branchId: string, input: RoleInput): Promise<'ok' | 'exists'> {
  if (isMock()) {
    if (
      roles.some(
        (r) => r.branchId === branchId && r.name.toLowerCase() === input.name.toLowerCase(),
      )
    )
      return 'exists'
    roles.push({ id: randomUUID(), branchId, name: input.name, headcount: input.headcount })
    return 'ok'
  }
  const r = await getPool().query(
    `INSERT INTO ministry_roles (branch_id, name, headcount) VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING RETURNING id`,
    [branchId, input.name, input.headcount],
  )
  return r.rows.length > 0 ? 'ok' : 'exists'
}

/** Hapus peran beserta tim dan jadwalnya. */
export async function deleteRole(branchId: string, id: string): Promise<boolean> {
  if (isMock()) {
    const i = roles.findIndex((r) => r.id === id && r.branchId === branchId)
    if (i < 0) return false
    roles.splice(i, 1)
    for (const list of [pool, assignments] as { roleId: string }[][])
      for (let j = list.length - 1; j >= 0; j--) if (list[j].roleId === id) list.splice(j, 1)
    return true
  }
  const r = await getPool().query(
    'DELETE FROM ministry_roles WHERE id = $1 AND branch_id = $2 RETURNING id',
    [id, branchId],
  )
  return r.rows.length > 0
}

/** Tim (pool) per peran: roleId → memberId[]. */
export async function listPool(branchId: string): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {}
  if (isMock()) {
    for (const r of roles.filter((x) => x.branchId === branchId))
      out[r.id] = pool.filter((p) => p.roleId === r.id).map((p) => p.memberId)
    return out
  }
  const r = await getPool().query(
    `SELECT p.role_id, p.member_id FROM ministry_pool p
       JOIN ministry_roles r ON r.id = p.role_id WHERE r.branch_id = $1 ORDER BY p.member_id`,
    [branchId],
  )
  for (const x of r.rows) (out[String(x.role_id)] ??= []).push(String(x.member_id))
  return out
}

export async function addToPool(
  branchId: string,
  roleId: string,
  memberId: string,
): Promise<'ok' | 'not_found' | 'already'> {
  if (!(await ownsRole(branchId, roleId))) return 'not_found'
  if (isMock()) {
    if (pool.some((p) => p.roleId === roleId && p.memberId === memberId)) return 'already'
    pool.push({ roleId, memberId })
    return 'ok'
  }
  const r = await getPool().query(
    'INSERT INTO ministry_pool (role_id, member_id) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING role_id',
    [roleId, memberId],
  )
  return r.rows.length > 0 ? 'ok' : 'already'
}

/** Keluarkan dari tim: jadwal mendatang (`serviceDate >= today`) ikut dibuang, riwayat tetap. */
export async function removeFromPool(
  branchId: string,
  roleId: string,
  memberId: string,
  today: string,
): Promise<boolean> {
  if (!(await ownsRole(branchId, roleId))) return false
  if (isMock()) {
    const i = pool.findIndex((p) => p.roleId === roleId && p.memberId === memberId)
    if (i < 0) return false
    pool.splice(i, 1)
    for (let j = assignments.length - 1; j >= 0; j--) {
      const a = assignments[j]
      if (a.roleId === roleId && a.memberId === memberId && a.serviceDate >= today)
        assignments.splice(j, 1)
    }
    return true
  }
  const r = await getPool().query(
    'DELETE FROM ministry_pool WHERE role_id = $1 AND member_id = $2 RETURNING role_id',
    [roleId, memberId],
  )
  if (r.rows.length === 0) return false
  await getPool().query(
    'DELETE FROM ministry_assignments WHERE role_id = $1 AND member_id = $2 AND service_date >= $3',
    [roleId, memberId, today],
  )
  return true
}

export async function listAssignments(branchId: string, date: string): Promise<Assignment[]> {
  if (isMock())
    return assignments
      .filter((a) => a.branchId === branchId && a.serviceDate === date)
      .map((a) => ({
        id: a.id,
        roleId: a.roleId,
        memberId: a.memberId,
        serviceDate: a.serviceDate,
        status: a.status,
      }))
  const r = await getPool().query(
    `SELECT id, role_id, member_id, service_date::text AS service_date, status
       FROM ministry_assignments WHERE branch_id = $1 AND service_date = $2 ORDER BY created_at, id`,
    [branchId, date],
  )
  return r.rows.map(toAssignment)
}

export type AssignResult = 'ok' | 'not_found' | 'not_in_pool' | 'already' | 'full'

/** Tugaskan anggota tim ke peran pada tanggal itu. Menolak bila bukan anggota tim, sudah ditugaskan, atau penuh. */
export async function assign(
  branchId: string,
  roleId: string,
  memberId: string,
  date: string,
): Promise<AssignResult> {
  if (!(await ownsRole(branchId, roleId))) return 'not_found'
  if (isMock()) {
    const role = roles.find((r) => r.id === roleId)!
    if (!pool.some((p) => p.roleId === roleId && p.memberId === memberId)) return 'not_in_pool'
    const same = assignments.filter((a) => a.roleId === roleId && a.serviceDate === date)
    if (same.some((a) => a.memberId === memberId)) return 'already'
    if (same.filter((a) => a.status !== 'swapped').length >= role.headcount) return 'full'
    assignments.push({
      id: randomUUID(),
      branchId,
      roleId,
      memberId,
      serviceDate: date,
      status: 'pending',
    })
    return 'ok'
  }
  const pg = getPool()
  const inPool = await pg.query(
    'SELECT 1 FROM ministry_pool WHERE role_id = $1 AND member_id = $2',
    [roleId, memberId],
  )
  if (inPool.rows.length === 0) return 'not_in_pool'
  const r = await pg.query(
    `INSERT INTO ministry_assignments (branch_id, role_id, member_id, service_date)
     SELECT $1, $2, $3, $4
      WHERE (SELECT count(*) FROM ministry_assignments
              WHERE role_id = $2 AND service_date = $4 AND status <> 'swapped')
            < (SELECT headcount FROM ministry_roles WHERE id = $2)
     ON CONFLICT (role_id, service_date, member_id) DO NOTHING RETURNING id`,
    [branchId, roleId, memberId, date],
  )
  if (r.rows.length > 0) return 'ok'
  const dup = await pg.query(
    'SELECT 1 FROM ministry_assignments WHERE role_id = $1 AND service_date = $2 AND member_id = $3',
    [roleId, date, memberId],
  )
  return dup.rows.length > 0 ? 'already' : 'full'
}

export async function unassign(branchId: string, id: string): Promise<boolean> {
  if (isMock()) {
    const i = assignments.findIndex((a) => a.id === id && a.branchId === branchId)
    if (i < 0) return false
    assignments.splice(i, 1)
    return true
  }
  const r = await getPool().query(
    'DELETE FROM ministry_assignments WHERE id = $1 AND branch_id = $2 RETURNING id',
    [id, branchId],
  )
  return r.rows.length > 0
}

export type MyAssignment = {
  id: string
  roleName: string
  serviceDate: string
  status: AssignmentStatus
  swapRequested: boolean
}

/** Jadwal seorang jemaat mulai tanggal `from` (untuk perangkatnya sendiri). */
export async function listMemberAssignments(
  memberId: string,
  from: string,
): Promise<MyAssignment[]> {
  if (isMock())
    return assignments
      .filter((a) => a.memberId === memberId && a.serviceDate >= from)
      .map((a) => ({
        id: a.id,
        roleName: roles.find((r) => r.id === a.roleId)?.name ?? '',
        serviceDate: a.serviceDate,
        status: a.status,
        swapRequested: swaps.some((w) => w.assignmentId === a.id && w.status === 'open'),
      }))
      .sort(
        (a, b) =>
          a.serviceDate.localeCompare(b.serviceDate) || a.roleName.localeCompare(b.roleName),
      )
  const r = await getPool().query(
    `SELECT a.id, r.name AS role_name, a.service_date::text AS service_date, a.status,
            EXISTS (SELECT 1 FROM ministry_swaps w WHERE w.assignment_id = a.id AND w.status = 'open') AS swap_requested
       FROM ministry_assignments a JOIN ministry_roles r ON r.id = a.role_id
      WHERE a.member_id = $1 AND a.service_date >= $2 ORDER BY a.service_date, r.name, a.id`,
    [memberId, from],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    roleName: String(x.role_name),
    serviceDate: dateText(x.service_date),
    status: String(x.status) as AssignmentStatus,
    swapRequested: Boolean(x.swap_requested),
  }))
}

/** Jemaat menjawab jadwalnya sendiri (hanya yang belum lewat dan belum ditukar). */
export async function respondAssignment(
  memberId: string,
  id: string,
  status: 'accepted' | 'declined',
  today: string,
): Promise<boolean> {
  if (isMock()) {
    const a = assignments.find(
      (x) =>
        x.id === id && x.memberId === memberId && x.serviceDate >= today && x.status !== 'swapped',
    )
    if (!a) return false
    a.status = status
    return true
  }
  const r = await getPool().query(
    `UPDATE ministry_assignments SET status = $3
      WHERE id = $1 AND member_id = $2 AND service_date >= $4 AND status <> 'swapped' RETURNING id`,
    [id, memberId, status, today],
  )
  return r.rows.length > 0
}

/** Jadwal cabang pada rentang tanggal (termasuk ujung). */
export async function listAssignmentsRange(
  branchId: string,
  from: string,
  to: string,
): Promise<Assignment[]> {
  if (isMock())
    return assignments
      .filter((a) => a.branchId === branchId && a.serviceDate >= from && a.serviceDate <= to)
      .map((a) => ({
        id: a.id,
        roleId: a.roleId,
        memberId: a.memberId,
        serviceDate: a.serviceDate,
        status: a.status,
      }))
  const r = await getPool().query(
    `SELECT id, role_id, member_id, service_date::text AS service_date, status
       FROM ministry_assignments WHERE branch_id = $1 AND service_date BETWEEN $2 AND $3
      ORDER BY service_date, created_at, id`,
    [branchId, from, to],
  )
  return r.rows.map(toAssignment)
}

/** Tanggal terakhir tiap orang bertugas sebelum `before` (untuk rotasi adil). */
export async function lastServedBefore(
  branchId: string,
  before: string,
): Promise<Record<string, string>> {
  if (isMock()) {
    const out: Record<string, string> = {}
    for (const a of assignments)
      if (
        a.branchId === branchId &&
        a.serviceDate < before &&
        (out[a.memberId] ?? '') < a.serviceDate
      )
        out[a.memberId] = a.serviceDate
    return out
  }
  const r = await getPool().query(
    `SELECT member_id, max(service_date)::text AS d FROM ministry_assignments
      WHERE branch_id = $1 AND service_date < $2 GROUP BY member_id`,
    [branchId, before],
  )
  return Object.fromEntries(r.rows.map((x) => [String(x.member_id), String(x.d)]))
}

/** Jemaat meminta ditukar dari jadwalnya sendiri (belum lewat, belum ditukar). Permintaan terbuka hanya satu. */
export async function requestSwap(
  memberId: string,
  assignmentId: string,
  today: string,
): Promise<boolean> {
  if (isMock()) {
    const a = assignments.find(
      (x) =>
        x.id === assignmentId &&
        x.memberId === memberId &&
        x.serviceDate >= today &&
        x.status !== 'swapped',
    )
    if (!a) return false
    if (!swaps.some((w) => w.assignmentId === assignmentId && w.status === 'open'))
      swaps.push({ id: randomUUID(), assignmentId, status: 'open' })
    return true
  }
  const r = await getPool().query(
    `INSERT INTO ministry_swaps (assignment_id)
     SELECT id FROM ministry_assignments
      WHERE id = $1 AND member_id = $2 AND service_date >= $3 AND status <> 'swapped'
     ON CONFLICT DO NOTHING RETURNING id`,
    [assignmentId, memberId, today],
  )
  if (r.rows.length > 0) return true
  const exists = await getPool().query(
    `SELECT 1 FROM ministry_swaps w JOIN ministry_assignments a ON a.id = w.assignment_id
      WHERE w.assignment_id = $1 AND a.member_id = $2 AND w.status = 'open'`,
    [assignmentId, memberId],
  )
  return exists.rows.length > 0
}

export type OpenSwap = { id: string; assignmentId: string }

/** Permintaan tukar yang menunggu keputusan pengurus (assignment id → untuk dicocokkan dengan jadwal). */
export async function listOpenSwaps(branchId: string): Promise<OpenSwap[]> {
  if (isMock())
    return swaps
      .filter(
        (w) =>
          w.status === 'open' &&
          assignments.some((a) => a.id === w.assignmentId && a.branchId === branchId),
      )
      .map((w) => ({ id: w.id, assignmentId: w.assignmentId }))
  const r = await getPool().query(
    `SELECT w.id, w.assignment_id FROM ministry_swaps w
       JOIN ministry_assignments a ON a.id = w.assignment_id
      WHERE a.branch_id = $1 AND w.status = 'open' ORDER BY w.created_at, w.id`,
    [branchId],
  )
  return r.rows.map((x) => ({ id: String(x.id), assignmentId: String(x.assignment_id) }))
}

/** Pengurus menolak permintaan tukar (penugasan tetap). */
export async function rejectSwap(branchId: string, swapId: string): Promise<boolean> {
  if (isMock()) {
    const w = swaps.find((x) => x.id === swapId && x.status === 'open')
    if (!w || !assignments.some((a) => a.id === w.assignmentId && a.branchId === branchId))
      return false
    w.status = 'rejected'
    return true
  }
  const r = await getPool().query(
    `UPDATE ministry_swaps w SET status = 'rejected'
       FROM ministry_assignments a
      WHERE w.id = $1 AND w.status = 'open' AND a.id = w.assignment_id AND a.branch_id = $2
      RETURNING w.id`,
    [swapId, branchId],
  )
  return r.rows.length > 0
}

export type ReplaceResult = 'ok' | 'not_found' | 'not_in_pool' | 'already'

/**
 * Ganti petugas: penugasan lama ditandai "ditukar" (riwayat tetap) dan penggantinya (anggota tim peran yang sama)
 * mendapat penugasan baru "belum konfirmasi". Permintaan tukar terbuka untuk penugasan itu ditutup sebagai disetujui.
 */
export async function replaceAssignment(
  branchId: string,
  assignmentId: string,
  newMemberId: string,
): Promise<ReplaceResult> {
  if (isMock()) {
    const old = assignments.find(
      (a) => a.id === assignmentId && a.branchId === branchId && a.status !== 'swapped',
    )
    if (!old) return 'not_found'
    if (!pool.some((p) => p.roleId === old.roleId && p.memberId === newMemberId))
      return 'not_in_pool'
    if (
      assignments.some(
        (a) =>
          a.roleId === old.roleId &&
          a.serviceDate === old.serviceDate &&
          a.memberId === newMemberId,
      )
    )
      return 'already'
    old.status = 'swapped'
    assignments.push({
      id: randomUUID(),
      branchId,
      roleId: old.roleId,
      memberId: newMemberId,
      serviceDate: old.serviceDate,
      status: 'pending',
    })
    for (const w of swaps)
      if (w.assignmentId === assignmentId && w.status === 'open') w.status = 'approved'
    return 'ok'
  }
  const pg = getPool()
  const old = await pg.query(
    `SELECT role_id, service_date::text AS d FROM ministry_assignments
      WHERE id = $1 AND branch_id = $2 AND status <> 'swapped'`,
    [assignmentId, branchId],
  )
  if (old.rows.length === 0) return 'not_found'
  const { role_id: roleId, d } = old.rows[0] as { role_id: string; d: string }
  const inPool = await pg.query(
    'SELECT 1 FROM ministry_pool WHERE role_id = $1 AND member_id = $2',
    [roleId, newMemberId],
  )
  if (inPool.rows.length === 0) return 'not_in_pool'
  const dup = await pg.query(
    'SELECT 1 FROM ministry_assignments WHERE role_id = $1 AND service_date = $2 AND member_id = $3',
    [roleId, d, newMemberId],
  )
  if (dup.rows.length > 0) return 'already'
  // Satu pernyataan: penukaran + penugasan baru + penutupan permintaan, semua atau tidak sama sekali.
  const r = await pg.query(
    `WITH o AS (
       UPDATE ministry_assignments SET status = 'swapped'
        WHERE id = $1 AND branch_id = $2 AND status <> 'swapped' RETURNING role_id, service_date
     ), n AS (
       INSERT INTO ministry_assignments (branch_id, role_id, member_id, service_date)
       SELECT $2, role_id, $3, service_date FROM o RETURNING id
     ), w AS (
       UPDATE ministry_swaps SET status = 'approved' WHERE assignment_id = $1 AND status = 'open'
     )
     SELECT id FROM n`,
    [assignmentId, branchId, newMemberId],
  )
  return r.rows.length > 0 ? 'ok' : 'not_found'
}

export type ReminderTarget = { id: string; memberId: string; roleName: string }

/** Penugasan pada tanggal itu (semua cabang) yang layak diingatkan: belum menolak dan belum ditukar. */
export async function listReminderTargets(date: string): Promise<ReminderTarget[]> {
  if (isMock())
    return assignments
      .filter((a) => a.serviceDate === date && (a.status === 'pending' || a.status === 'accepted'))
      .map((a) => ({
        id: a.id,
        memberId: a.memberId,
        roleName: roles.find((r) => r.id === a.roleId)?.name ?? '',
      }))
  const r = await getPool().query(
    `SELECT a.id, a.member_id, r.name AS role_name
       FROM ministry_assignments a JOIN ministry_roles r ON r.id = a.role_id
      WHERE a.service_date = $1 AND a.status IN ('pending', 'accepted') ORDER BY a.id`,
    [date],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    memberId: String(x.member_id),
    roleName: String(x.role_name),
  }))
}

/**
 * Cabang yang masih punya penugasan belum dijawab pada tanggal itu (semua cabang). Yang sedang minta ditukar tidak
 * dihitung: pengurus sudah memegangnya di rekap. Hanya cabang dan jumlah; tanpa nama.
 */
export async function listUnconfirmedByBranch(
  date: string,
): Promise<{ branchId: string; count: number }[]> {
  if (isMock()) {
    const counts = new Map<string, number>()
    for (const a of assignments)
      if (
        a.serviceDate === date &&
        a.status === 'pending' &&
        !swaps.some((w) => w.status === 'open' && w.assignmentId === a.id)
      )
        counts.set(a.branchId, (counts.get(a.branchId) ?? 0) + 1)
    return [...counts].map(([branchId, count]) => ({ branchId, count }))
  }
  const r = await getPool().query(
    `SELECT a.branch_id, count(*)::int AS n FROM ministry_assignments a
      WHERE a.service_date = $1 AND a.status = 'pending'
        AND NOT EXISTS (SELECT 1 FROM ministry_swaps w WHERE w.assignment_id = a.id AND w.status = 'open')
      GROUP BY a.branch_id ORDER BY a.branch_id`,
    [date],
  )
  return r.rows.map((x) => ({ branchId: String(x.branch_id), count: Number(x.n) }))
}
