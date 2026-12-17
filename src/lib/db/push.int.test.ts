import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const [PUSAT, TIMUR] = [DEMO_BRANCHES[0].id, DEMO_BRANCHES[1].id]
const T0 = new Date('2026-12-17T03:00:00Z')
const sub = (n: number, topics: ('renungan' | 'pengumuman')[] = ['renungan']) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
  keys: { p256dh: 'p256', auth: 'auth' },
  topics,
})

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  for (const t of ['push_subscriptions', 'push_dispatches', 'churches'])
    await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('push di Postgres sungguhan', () => {
  it('upsert per endpoint, saring topik/cabang, hapus', async () => {
    const d = await import('@/lib/data/push')
    await d.upsertSubscription(PUSAT, sub(1), T0)
    await d.upsertSubscription(PUSAT, sub(2, ['pengumuman']), T0)
    await d.upsertSubscription(TIMUR, sub(3), T0)
    expect((await d.listSubscriptions(PUSAT, 'renungan')).map((s) => s.endpoint)).toEqual([
      sub(1).endpoint,
    ])
    await d.upsertSubscription(PUSAT, sub(1, ['pengumuman']), T0)
    expect(await d.listSubscriptions(PUSAT, 'renungan')).toEqual([])
    expect((await d.listSubscriptions(PUSAT, 'pengumuman')).length).toBe(2)
    expect(await d.removeSubscription(sub(1).endpoint)).toBe(true)
    expect(await d.removeSubscription(sub(1).endpoint)).toBe(false)
  })
  it('throttle, klaim sekali, dan DB menolak endpoint non-https / topik persembahan', async () => {
    const d = await import('@/lib/data/push')
    for (let i = 0; i < 30; i++) await d.upsertSubscription(PUSAT, sub(i), T0)
    expect(await d.upsertSubscription(PUSAT, sub(99), T0)).toBe('throttled')
    expect(await d.upsertSubscription(PUSAT, sub(5, ['pengumuman']), T0)).toBe('ok')
    expect(await d.claimDispatch('renungan', 'x')).toBe(true)
    expect(await d.claimDispatch('renungan', 'x')).toBe(false)
    await d.releaseDispatch('renungan', 'x')
    expect(await d.claimDispatch('renungan', 'x')).toBe(true)
    await expect(
      d.upsertSubscription(TIMUR, { ...sub(200), endpoint: 'http://fcm.googleapis.com/x' }, T0),
    ).rejects.toThrow()
    await expect(
      d.upsertSubscription(TIMUR, { ...sub(201), topics: ['persembahan' as 'renungan'] }, T0),
    ).rejects.toThrow()
  })
})
