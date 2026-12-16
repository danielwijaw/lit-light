import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_CHURCH } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())

beforeEach(async () => {
  await db.pool.query('DELETE FROM churches')
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('profil gereja dari Postgres sungguhan', () => {
  it('tanpa data → null', async () => {
    const { getChurchProfile } = await import('@/lib/data/church')
    expect(await getChurchProfile()).toBeNull()
  })

  it('hasil seed terbaca berurutan dengan jam berformat HH:MM', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    const { getChurchProfile } = await import('@/lib/data/church')
    const profile = await getChurchProfile()
    expect(profile?.name).toBe(DEMO_CHURCH.name)
    expect(profile?.serviceTimes).toEqual(DEMO_CHURCH.serviceTimes)
  })

  it('seed idempotent: dijalankan dua kali tidak menggandakan jadwal', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    await seedDemo(db.pool, { withAdmin: false })
    const count = await db.pool.query('SELECT count(*)::int AS n FROM service_times')
    expect(count.rows[0].n).toBe(DEMO_CHURCH.serviceTimes.length)
  })
})
