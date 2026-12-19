import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

async function load() {
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'true')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  return import('./staff-notifications')
}
afterEach(() => vi.unstubAllEnvs())
let t: Awaited<ReturnType<typeof load>>
beforeEach(async () => {
  t = await load()
})

const n = (userId: string, kind = 'pengajuan') => ({
  userId,
  branchId: null,
  kind,
  title: 'Judul',
  body: 'Isi',
  url: '/admin/pengajuan',
})

describe('notifikasi (mode demo)', () => {
  it('membuat, mendaftar milik sendiri saja, menghitung dan menandai dibaca', async () => {
    await t.createNotifications([])
    await t.createNotifications([n('u1'), n('u1', 'usulan_qris'), n('u2')])
    const mine = await t.listNotifications('u1')
    expect(mine).toHaveLength(2)
    expect(mine.every((x) => !x.read)).toBe(true)
    expect(await t.countUnread('u1')).toBe(2)
    expect(await t.countUnread('u2')).toBe(1)

    // tidak bisa menandai milik orang lain; id asing tidak berpengaruh
    expect(await t.markRead('u2', mine[0]!.id)).toBe(false)
    expect(await t.markRead('u1', mine[0]!.id)).toBe(true)
    expect(await t.markRead('u1', mine[0]!.id)).toBe(false) // sudah dibaca
    expect(await t.countUnread('u1')).toBe(1)
    expect(await t.markAllRead('u1')).toBe(1)
    expect(await t.countUnread('u1')).toBe(0)
    expect(await t.countUnread('u2')).toBe(1)
    expect((await t.listNotifications('u1', 1)).length).toBe(1)
  })

  it('membuang yang lebih dari 90 hari', async () => {
    await t.createNotifications([n('u1')])
    expect(await t.purgeOldNotifications(new Date())).toBe(0)
    const far = new Date(Date.now() + (t.NOTIFICATION_RETENTION_DAYS + 1) * 86_400_000)
    expect(await t.purgeOldNotifications(far)).toBe(1)
    expect(await t.listNotifications('u1')).toEqual([])
  })

  it('langganan push: simpan, pindah akun, lepas hanya oleh pemilik, buang paksa', async () => {
    const sub = { endpoint: 'https://fcm.googleapis.com/x', p256dh: 'p', auth: 'a' }
    expect(await t.listStaffSubscriptions([])).toEqual([])
    await t.upsertStaffSubscription('u1', sub)
    expect(await t.hasStaffSubscription('u1')).toBe(true)
    expect(await t.listStaffSubscriptions(['u1', 'u2'])).toEqual([sub])
    await t.upsertStaffSubscription('u2', sub) // perangkat sama, akun lain → pindah
    expect(await t.hasStaffSubscription('u1')).toBe(false)
    expect(await t.removeStaffSubscription('u1', sub.endpoint)).toBe(false)
    expect(await t.removeStaffSubscription('u2', sub.endpoint)).toBe(true)
    await t.upsertStaffSubscription('u1', sub)
    await t.dropStaffSubscription(sub.endpoint)
    await t.dropStaffSubscription(sub.endpoint)
    expect(await t.hasStaffSubscription('u1')).toBe(false)
  })

  it('reset untuk tes mengosongkan semuanya', async () => {
    await t.createNotifications([n('u1')])
    t.resetMockStaffNotifications()
    expect(await t.countUnread('u1')).toBe(0)
  })
})
