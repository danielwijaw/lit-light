import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const PUSAT = DEMO_BRANCHES[0].id
const v = {
  guestMonths: 1,
  prayerClosedDays: 7,
  prayerOpenMonths: 2,
  requestClosedDays: 20,
  requestOpenMonths: 3,
}

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  await db.pool.query('DELETE FROM retention_settings')
  await db.pool.query('DELETE FROM guests')
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('retensi (Postgres)', () => {
  it('bawaan, simpan, timpa; batas dijaga basis data', async () => {
    const d = await import('@/lib/data/retention')
    expect((await d.getRetention(PUSAT)).prayerClosedDays).toBe(90)
    await d.saveRetention(PUSAT, v)
    expect(await d.getRetention(PUSAT)).toEqual(v)
    await d.saveRetention(PUSAT, { ...v, guestMonths: 5 })
    expect((await d.getRetention(PUSAT)).guestMonths).toBe(5)
    await expect(d.saveRetention(PUSAT, { ...v, guestMonths: 13 })).rejects.toThrow()
  })

  it('kartu tamu baru kedaluwarsa menurut pengaturan cabang', async () => {
    const d = await import('@/lib/data/retention')
    const g = await import('@/lib/data/guests')
    await d.saveRetention(PUSAT, v)
    const t0 = new Date('2026-01-01T00:00:00Z')
    await g.createGuest(
      PUSAT,
      { nickname: 'A', wa: '', companions: '', interests: [], consent: true },
      t0,
    )
    expect(await g.purgeExpiredGuests(new Date('2026-01-15T00:00:00Z'))).toBe(0)
    expect(await g.purgeExpiredGuests(new Date('2026-02-05T00:00:00Z'))).toBe(1)
  })
})
