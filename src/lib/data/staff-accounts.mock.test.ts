import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_ADMIN, DEMO_SECRETARY } from '@/lib/mock/fixtures'

// Better Auth asli dengan basis data memori (USE_MOCK_DATA=true): membuktikan akun hasil seam benar-benar bisa masuk.
async function load() {
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'true')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  const [accounts, auth, grants] = await Promise.all([
    import('./staff-accounts'),
    import('@/lib/auth/auth'),
    import('./grants'),
  ])
  return { ...accounts, api: auth.getAuth().api, grants }
}
afterEach(() => vi.unstubAllEnvs())
let t: Awaited<ReturnType<typeof load>>
beforeEach(async () => {
  t = await load()
})

describe('createStaffAccount', () => {
  it('membuat akun yang bisa masuk dengan nama pengguna + sandi sementara, wajib ganti sandi', async () => {
    const r = await t.createStaffAccount({ name: 'Sari Dewi', username: 'sari' })
    expect(r.status).toBe('ok')
    if (r.status !== 'ok') return
    expect(r.password).toHaveLength(12)
    const res = await t.api.signInUsername({ body: { username: 'Sari', password: r.password } })
    expect(res.user).toMatchObject({ id: r.userId, mustChangePassword: true })
    const listed = (await t.grants.listStaff()).find((s) => s.userId === r.userId)
    expect(listed).toMatchObject({
      username: 'sari',
      mustChangePassword: true,
      disabled: false,
      grants: [],
    })
    expect(listed?.email).toBe('sari@pengurus.litlight.invalid')
  })

  it('menolak nama pengguna yang sudah dipakai (termasuk akun demo)', async () => {
    expect(await t.createStaffAccount({ name: 'Lain', username: 'admin' })).toEqual({
      status: 'username_taken',
    })
    await t.createStaffAccount({ name: 'Sari', username: 'sari' })
    expect(await t.createStaffAccount({ name: 'Sari 2', username: 'sari' })).toEqual({
      status: 'username_taken',
    })
  })

  it('akun baru bisa diberi peran', async () => {
    const r = await t.createStaffAccount({ name: 'Sari', username: 'sari' })
    if (r.status !== 'ok') throw new Error('gagal')
    expect(await t.grants.addGrant(r.userId, { role: 'secretary', branchId: 'b1' }, 'x')).toBe('ok')
  })
})

describe('resetStaffPassword', () => {
  it('sandi baru berlaku, yang lama tidak; wajib ganti lagi', async () => {
    const r = await t.createStaffAccount({ name: 'Sari', username: 'sari' })
    if (r.status !== 'ok') throw new Error('gagal')
    const reset = await t.resetStaffPassword(r.userId)
    expect(reset.status).toBe('ok')
    if (reset.status !== 'ok') return
    await expect(
      t.api.signInUsername({ body: { username: 'sari', password: r.password } }),
    ).rejects.toThrow()
    const res = await t.api.signInUsername({ body: { username: 'sari', password: reset.password } })
    expect(res.user).toMatchObject({ mustChangePassword: true })
  })

  it('akun demo direset tanpa mengganggu akun lain; akun tak dikenal ditolak', async () => {
    expect((await t.resetStaffPassword(DEMO_SECRETARY.id)).status).toBe('ok')
    const stillOk = await t.api.signInEmail({
      body: { email: DEMO_ADMIN.email, password: DEMO_ADMIN.password },
    })
    expect(stillOk.user.id).toBe(DEMO_ADMIN.id)
    expect(await t.resetStaffPassword('tidak-ada')).toEqual({ status: 'no_user' })
  })

  it('akun nonaktif tidak bisa direset', async () => {
    expect(await t.setStaffDisabled(DEMO_SECRETARY.id, true, DEMO_ADMIN.id)).toBe('ok')
    expect(await t.resetStaffPassword(DEMO_SECRETARY.id)).toEqual({ status: 'disabled' })
  })
})

describe('setStaffDisabled', () => {
  it('menonaktifkan menandai akun dan mengaktifkan lagi memulihkannya', async () => {
    expect(await t.setStaffDisabled(DEMO_SECRETARY.id, true, DEMO_ADMIN.id)).toBe('ok')
    let row = (await t.grants.listStaff()).find((s) => s.userId === DEMO_SECRETARY.id)
    expect(row?.disabled).toBe(true)
    const res = await t.api.signInEmail({
      body: { email: DEMO_SECRETARY.email, password: DEMO_SECRETARY.password },
    })
    expect((res.user as { disabledAt?: Date | null }).disabledAt).toBeTruthy()
    expect(await t.setStaffDisabled(DEMO_SECRETARY.id, false, DEMO_ADMIN.id)).toBe('ok')
    row = (await t.grants.listStaff()).find((s) => s.userId === DEMO_SECRETARY.id)
    expect(row?.disabled).toBe(false)
  })

  it('tidak boleh menonaktifkan diri sendiri', async () => {
    expect(await t.setStaffDisabled(DEMO_ADMIN.id, true, DEMO_ADMIN.id)).toBe('self')
  })

  it('tidak boleh menonaktifkan Admin Gereja aktif terakhir; boleh bila ada admin lain aktif', async () => {
    expect(await t.setStaffDisabled(DEMO_ADMIN.id, true, 'orang-lain')).toBe('last_admin')
    await t.grants.addGrant(DEMO_SECRETARY.id, { role: 'church_admin', branchId: null }, 'x')
    expect(await t.setStaffDisabled(DEMO_ADMIN.id, true, DEMO_SECRETARY.id)).toBe('ok')
    // kini sekretaris (admin) tinggal satu-satunya yang aktif
    expect(await t.setStaffDisabled(DEMO_SECRETARY.id, true, 'orang-lain')).toBe('last_admin')
  })

  it('akun tak dikenal → no_user', async () => {
    expect(await t.setStaffDisabled('tidak-ada', true, DEMO_ADMIN.id)).toBe('no_user')
  })
})

describe('clearMustChangePassword', () => {
  it('melepas penanda sandi sementara', async () => {
    const r = await t.createStaffAccount({ name: 'Sari', username: 'sari' })
    if (r.status !== 'ok') throw new Error('gagal')
    await t.clearMustChangePassword(r.userId)
    const res = await t.api.signInUsername({ body: { username: 'sari', password: r.password } })
    expect(res.user).toMatchObject({ mustChangePassword: false })
    expect(
      (await t.grants.listStaff()).find((s) => s.userId === r.userId)?.mustChangePassword,
    ).toBe(false)
  })
})
