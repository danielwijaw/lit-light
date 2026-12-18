import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_ADMIN, DEMO_BRANCHES, DEMO_SECRETARY } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
  await seedDemo(db.pool, { withAdmin: true })
})
afterAll(() => db.close())
beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

const TIMUR = DEMO_BRANCHES[1].id
const admin = { role: 'church_admin' as const, branchId: null }

describe('kelola peran di Postgres sungguhan', () => {
  it('listStaff memuat semua akun dengan perannya', async () => {
    const { listStaff } = await import('@/lib/data/grants')
    const staff = await listStaff()
    expect(staff.map((s) => s.userId).sort()).toEqual([DEMO_ADMIN.id, DEMO_SECRETARY.id].sort())
    expect(staff.find((s) => s.userId === DEMO_ADMIN.id)!.grants).toEqual([admin])
  })

  it('memberi peran: ok, duplikat (termasuk admin tanpa cabang), akun tak ada', async () => {
    const { addGrant, getGrants } = await import('@/lib/data/grants')
    const g = { role: 'treasurer' as const, branchId: TIMUR }
    expect(await addGrant(DEMO_SECRETARY.id, g, DEMO_ADMIN.id)).toBe('ok')
    expect(await addGrant(DEMO_SECRETARY.id, g, DEMO_ADMIN.id)).toBe('duplicate')
    expect(await addGrant(DEMO_ADMIN.id, admin, DEMO_ADMIN.id)).toBe('duplicate')
    expect(await addGrant('tak-ada', g, DEMO_ADMIN.id)).toBe('no_user')
    expect(await getGrants(DEMO_SECRETARY.id)).toContainEqual(g)
    const by = await db.pool.query(
      `SELECT granted_by FROM user_roles WHERE user_id = $1 AND role = 'treasurer'`,
      [DEMO_SECRETARY.id],
    )
    expect(by.rows[0].granted_by).toBe(DEMO_ADMIN.id)
  })

  it('mencabut: peran biasa ok, tak ada → not_found, Admin Gereja terakhir dijaga atomik', async () => {
    const { removeGrant, addGrant } = await import('@/lib/data/grants')
    expect(await removeGrant(DEMO_SECRETARY.id, { role: 'treasurer', branchId: TIMUR })).toBe('ok')
    expect(await removeGrant(DEMO_SECRETARY.id, { role: 'treasurer', branchId: TIMUR })).toBe(
      'not_found',
    )
    expect(await removeGrant(DEMO_ADMIN.id, admin)).toBe('last_admin')
    expect(await addGrant(DEMO_SECRETARY.id, admin, DEMO_ADMIN.id)).toBe('ok')
    expect(await removeGrant(DEMO_ADMIN.id, admin)).toBe('ok')
    expect(await removeGrant(DEMO_SECRETARY.id, admin)).toBe('last_admin')
  })
})
