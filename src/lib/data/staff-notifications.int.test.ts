import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { seedDemo } from '@/lib/db/seed'
import { DEMO_ADMIN, DEMO_BRANCHES, DEMO_SECRETARY } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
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

const item = (userId: string, branchId: string | null = DEMO_BRANCHES[0].id) => ({
  userId,
  branchId,
  kind: 'pengajuan',
  title: 'Ada pengajuan layanan baru',
  body: 'Buka daftar pengajuan.',
  url: '/admin/pengajuan',
})

describe('notifikasi pengurus di Postgres sungguhan', () => {
  it('membuat, mendaftar, menghitung, menandai dibaca; milik orang lain tak tersentuh', async () => {
    const t = await import('./staff-notifications')
    await t.createNotifications([
      item(DEMO_ADMIN.id),
      item(DEMO_ADMIN.id, null),
      item(DEMO_SECRETARY.id),
    ])
    const mine = await t.listNotifications(DEMO_ADMIN.id)
    expect(mine).toHaveLength(2)
    expect(mine[0]).toMatchObject({ kind: 'pengajuan', url: '/admin/pengajuan', read: false })
    expect(await t.countUnread(DEMO_ADMIN.id)).toBe(2)

    expect(await t.markRead(DEMO_SECRETARY.id, mine[0]!.id)).toBe(false)
    expect(await t.markRead(DEMO_ADMIN.id, mine[0]!.id)).toBe(true)
    expect(await t.markRead(DEMO_ADMIN.id, mine[0]!.id)).toBe(false)
    expect(await t.markAllRead(DEMO_ADMIN.id)).toBe(1)
    expect(await t.countUnread(DEMO_ADMIN.id)).toBe(0)
    expect(await t.countUnread(DEMO_SECRETARY.id)).toBe(1)
  })

  it('batas DB: url harus jalur di situs ini', async () => {
    const t = await import('./staff-notifications')
    await expect(
      t.createNotifications([{ ...item(DEMO_ADMIN.id), url: 'https://jahat.example' }]),
    ).rejects.toThrow()
    await expect(
      t.createNotifications([{ ...item(DEMO_ADMIN.id), url: '//jahat.example' }]),
    ).rejects.toThrow()
  })

  it('membuang yang lama saja dan ikut terhapus bersama akun (cascade)', async () => {
    const t = await import('./staff-notifications')
    await db.pool.query(
      `UPDATE staff_notifications SET created_at = now() - interval '100 days' WHERE user_id = $1`,
      [DEMO_SECRETARY.id],
    )
    expect(await t.purgeOldNotifications(new Date())).toBe(1)
    expect(await t.countUnread(DEMO_ADMIN.id)).toBe(0)
    await t.createNotifications([item(DEMO_SECRETARY.id)])
    await db.pool.query(`DELETE FROM "user" WHERE id = $1`, [DEMO_SECRETARY.id])
    expect(
      (
        await db.pool.query('SELECT 1 FROM staff_notifications WHERE user_id = $1', [
          DEMO_SECRETARY.id,
        ])
      ).rows,
    ).toHaveLength(0)
  })

  it('langganan push: simpan, pindah akun lewat endpoint yang sama, lepas hanya oleh pemilik', async () => {
    const t = await import('./staff-notifications')
    const sub = { endpoint: 'https://fcm.googleapis.com/abc', p256dh: 'p', auth: 'a' }
    expect(await t.listStaffSubscriptions([])).toEqual([])
    await t.upsertStaffSubscription(DEMO_ADMIN.id, sub)
    expect(await t.hasStaffSubscription(DEMO_ADMIN.id)).toBe(true)
    await expect(
      t.upsertStaffSubscription(DEMO_ADMIN.id, { ...sub, endpoint: 'http://tidak-aman.example' }),
    ).rejects.toThrow()
    await t.upsertStaffSubscription(DEMO_ADMIN.id, { ...sub, auth: 'a2' })
    expect(await t.listStaffSubscriptions([DEMO_ADMIN.id])).toEqual([{ ...sub, auth: 'a2' }])
    expect(await t.removeStaffSubscription('orang-lain', sub.endpoint)).toBe(false)
    expect(await t.removeStaffSubscription(DEMO_ADMIN.id, sub.endpoint)).toBe(true)
    await t.upsertStaffSubscription(DEMO_ADMIN.id, sub)
    await t.dropStaffSubscription(sub.endpoint)
    expect(await t.hasStaffSubscription(DEMO_ADMIN.id)).toBe(false)
  })
})
