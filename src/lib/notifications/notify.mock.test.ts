import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEMO_ADMIN, DEMO_BRANCHES, DEMO_SECRETARY } from '@/lib/mock/fixtures'

// Tanpa mock modul data: perutean penerima (peran + izin demo) sampai tersimpan di daftar milik masing-masing.
async function load() {
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'true')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  const [notify, store, accounts] = await Promise.all([
    import('./notify'),
    import('@/lib/data/staff-notifications'),
    import('@/lib/data/staff-accounts'),
  ])
  return { ...notify, ...store, ...accounts }
}
afterEach(() => vi.unstubAllEnvs())

describe('notifyStaff (mode demo, data asli)', () => {
  it('usulan rekening: admin lain diberi tahu, pengaju dan sekretaris tidak', async () => {
    const t = await load()
    // hanya satu admin demo, jadi pengaju = admin → tidak ada penerima
    expect(
      await t.notifyStaff({
        kind: 'usulan_rekening',
        branchId: DEMO_BRANCHES[0].id,
        exceptUserId: DEMO_ADMIN.id,
      }),
    ).toEqual({ recipients: 0, pushed: 0 })
    expect(await t.countUnread(DEMO_SECRETARY.id)).toBe(0)
  })

  it('sandi direset: hanya pemilik akun yang melihatnya di daftarnya', async () => {
    const t = await load()
    await t.notifyStaff({ kind: 'sandi_direset', branchId: null, toUserId: DEMO_SECRETARY.id })
    const mine = await t.listNotifications(DEMO_SECRETARY.id)
    expect(mine).toHaveLength(1)
    expect(mine[0]).toMatchObject({ kind: 'sandi_direset', url: '/admin/keamanan' })
    expect(await t.countUnread(DEMO_ADMIN.id)).toBe(0)
  })

  it('akun yang dinonaktifkan tidak lagi menerima', async () => {
    const t = await load()
    await t.setStaffDisabled(DEMO_SECRETARY.id, true, DEMO_ADMIN.id)
    expect(
      await t.notifyStaff({ kind: 'sandi_direset', branchId: null, toUserId: DEMO_SECRETARY.id }),
    ).toEqual({ recipients: 0, pushed: 0 })
  })
})
