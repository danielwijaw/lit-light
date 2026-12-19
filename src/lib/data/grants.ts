import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { DEMO_GRANTS } from '@/lib/mock/fixtures'
import { mockStaff } from '@/lib/mock/staff'
import { ROLES, type Grant, type Role } from '@/lib/auth/permissions'

// Mode demo: salinan yang bisa diubah (hilang saat server restart), supaya UI kelola peran bisa dicoba.
let mockGrants: Record<string, { role: string; branchId: string | null }[]> | null = null
const mock = () => (mockGrants ??= structuredClone(DEMO_GRANTS))

/** Hanya untuk tes. */
export function resetMockGrants() {
  mockGrants = null
}

const mockUsers = () => [...mockStaff().values()]

const isRole = (value: unknown): value is Role => ROLES.includes(value as Role)

/** Grant peran milik satu pengguna. Baris dengan peran tak dikenal dibuang (fail-closed). */
export async function getGrants(userId: string): Promise<Grant[]> {
  let rows: { role: unknown; branchId: string | null }[]
  if (getEnv().USE_MOCK_DATA) {
    rows = mock()[userId] ?? []
  } else {
    const result = await getPool().query(
      'SELECT role, branch_id FROM user_roles WHERE user_id = $1',
      [userId],
    )
    rows = result.rows.map((r) => ({
      role: r.role,
      branchId: r.branch_id === null ? null : String(r.branch_id),
    }))
  }
  return rows.flatMap((r) => (isRole(r.role) ? [{ role: r.role, branchId: r.branchId }] : []))
}

export type StaffMember = {
  userId: string
  name: string
  username: string | null
  email: string
  disabled: boolean
  mustChangePassword: boolean
  grants: Grant[]
}

/** Semua akun pengurus beserta perannya (akun tanpa peran ikut, agar bisa diberi peran). Hanya untuk layar Admin Gereja. */
export async function listStaff(): Promise<StaffMember[]> {
  if (getEnv().USE_MOCK_DATA) {
    return mockUsers().map((u) => ({
      userId: u.userId,
      name: u.name,
      username: u.username,
      email: u.email,
      disabled: u.disabled,
      mustChangePassword: u.mustChangePassword,
      grants: (mock()[u.userId] ?? []).flatMap((g) =>
        isRole(g.role) ? [{ role: g.role, branchId: g.branchId }] : [],
      ),
    }))
  }
  const r = await getPool().query(
    `SELECT u.id, u.name, u.email, u.username, u."disabledAt", u."mustChangePassword", r.role, r.branch_id
       FROM "user" u LEFT JOIN user_roles r ON r.user_id = u.id
      ORDER BY u.name, u.id, r.role, r.branch_id`,
  )
  const byUser = new Map<string, StaffMember>()
  for (const row of r.rows) {
    const id = String(row.id)
    let m = byUser.get(id)
    if (!m)
      byUser.set(
        id,
        (m = {
          userId: id,
          name: String(row.name),
          username: row.username === null ? null : String(row.username),
          email: String(row.email),
          disabled: row.disabledAt !== null,
          mustChangePassword: row.mustChangePassword === true,
          grants: [],
        }),
      )
    if (isRole(row.role))
      m.grants.push({
        role: row.role,
        branchId: row.branch_id === null ? null : String(row.branch_id),
      })
  }
  return [...byUser.values()]
}

export type AddGrantResult = 'ok' | 'duplicate' | 'no_user'

export async function addGrant(
  userId: string,
  grant: Grant,
  grantedBy: string,
): Promise<AddGrantResult> {
  if (getEnv().USE_MOCK_DATA) {
    if (!mockStaff().has(userId)) return 'no_user'
    const list = (mock()[userId] ??= [])
    if (list.some((g) => g.role === grant.role && g.branchId === grant.branchId)) return 'duplicate'
    list.push({ role: grant.role, branchId: grant.branchId })
    return 'ok'
  }
  const pool = getPool()
  const u = await pool.query('SELECT 1 FROM "user" WHERE id = $1', [userId])
  if (u.rows.length === 0) return 'no_user'
  const r = await pool.query(
    `INSERT INTO user_roles (user_id, role, branch_id, granted_by) VALUES ($1, $2, $3, $4)
     ON CONFLICT DO NOTHING RETURNING id`,
    [userId, grant.role, grant.branchId, grantedBy],
  )
  return r.rows.length ? 'ok' : 'duplicate'
}

export type RemoveGrantResult = 'ok' | 'not_found' | 'last_admin'

/** Mencabut peran. Admin Gereja terakhir tidak bisa dicabut (dijaga atomik di SQL) agar gereja tak terkunci. */
export async function removeGrant(userId: string, grant: Grant): Promise<RemoveGrantResult> {
  if (getEnv().USE_MOCK_DATA) {
    const all = mock()
    const list = all[userId] ?? []
    const i = list.findIndex((g) => g.role === grant.role && g.branchId === grant.branchId)
    if (i < 0) return 'not_found'
    if (grant.role === 'church_admin') {
      const admins = Object.values(all)
        .flat()
        .filter((g) => g.role === 'church_admin').length
      if (admins <= 1) return 'last_admin'
    }
    list.splice(i, 1)
    return 'ok'
  }
  const pool = getPool()
  const r = await pool.query(
    `DELETE FROM user_roles
      WHERE user_id = $1 AND role = $2 AND branch_id IS NOT DISTINCT FROM $3::uuid
        AND (role <> 'church_admin' OR (SELECT count(*) FROM user_roles WHERE role = 'church_admin') > 1)
      RETURNING id`,
    [userId, grant.role, grant.branchId],
  )
  if (r.rows.length) return 'ok'
  const exists = await pool.query(
    'SELECT 1 FROM user_roles WHERE user_id = $1 AND role = $2 AND branch_id IS NOT DISTINCT FROM $3::uuid',
    [userId, grant.role, grant.branchId],
  )
  return exists.rows.length ? 'last_admin' : 'not_found'
}
