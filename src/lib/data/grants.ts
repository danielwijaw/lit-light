import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { DEMO_GRANTS } from '@/lib/mock/fixtures'
import { ROLES, type Grant, type Role } from '@/lib/auth/permissions'

const isRole = (value: unknown): value is Role => ROLES.includes(value as Role)

/** Grant peran milik satu pengguna. Baris dengan peran tak dikenal dibuang (fail-closed). */
export async function getGrants(userId: string): Promise<Grant[]> {
  let rows: { role: unknown; branchId: string | null }[]
  if (getEnv().USE_MOCK_DATA) {
    rows = DEMO_GRANTS[userId] ?? []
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
