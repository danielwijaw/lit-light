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

/** Hanya untuk tes. */
export function resetMockMinistry() {
  roles.length = 0
  pool.length = 0
  assignments.length = 0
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
    if (same.length >= role.headcount) return 'full'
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
      WHERE (SELECT count(*) FROM ministry_assignments WHERE role_id = $2 AND service_date = $4)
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
      }))
      .sort(
        (a, b) =>
          a.serviceDate.localeCompare(b.serviceDate) || a.roleName.localeCompare(b.roleName),
      )
  const r = await getPool().query(
    `SELECT a.id, r.name AS role_name, a.service_date::text AS service_date, a.status
       FROM ministry_assignments a JOIN ministry_roles r ON r.id = a.role_id
      WHERE a.member_id = $1 AND a.service_date >= $2 ORDER BY a.service_date, r.name, a.id`,
    [memberId, from],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    roleName: String(x.role_name),
    serviceDate: dateText(x.service_date),
    status: String(x.status) as AssignmentStatus,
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
