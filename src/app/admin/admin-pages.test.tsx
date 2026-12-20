import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getChurchProfile = vi.fn()
const getGrants = vi.fn()
const listAudit = vi.fn()
let mock = false
let demo = false
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ listAudit: (...a: unknown[]) => listAudit(...a) }))
vi.mock('@/lib/data/church', () => ({ getChurchProfile: () => getChurchProfile() }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/branches', () => ({
  listBranches: async () => [
    { id: 'b1', name: 'Pusat' },
    { id: 'b2', name: 'Timur' },
  ],
}))
const countNewRequests = vi.fn()
const countPending = vi.fn()
const countUnread = vi.fn()
vi.mock('@/lib/data/staff-notifications', () => ({
  countUnread: (...a: unknown[]) => countUnread(...a),
}))
vi.mock('@/lib/data/giving', () => ({ countPending: (...a: unknown[]) => countPending(...a) }))
vi.mock('@/lib/data/services', () => ({
  countNewRequests: (...a: unknown[]) => countNewRequests(...a),
}))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ USE_MOCK_DATA: mock, DEMO_MODE: demo }) }))
vi.mock('./masuk/actions', () => ({ signInAction: vi.fn(), signOutAction: vi.fn() }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import AdminHome from './page'
import MasukPage from './masuk/page'

beforeEach(() => {
  mock = false
  demo = false
  getSession.mockReset()
  getChurchProfile.mockReset()
  getGrants.mockReset().mockResolvedValue([{ role: 'church_admin', branchId: null }])
  listAudit.mockReset().mockResolvedValue([])
  countNewRequests.mockReset().mockResolvedValue(0)
  countPending.mockReset().mockResolvedValue(0)
  countUnread.mockReset().mockResolvedValue(0)
})

describe('/admin/masuk', () => {
  it('menampilkan form tanpa catatan demo di mode database', async () => {
    const html = renderToStaticMarkup(await MasukPage({ searchParams: Promise.resolve({}) }))
    expect(html).toContain('Masuk pengurus')
    expect(html).toContain('Lupa kata sandi?')
    expect(html).not.toContain('Mode demo')
    expect(html).not.toContain('role="alert"')
  })

  it('DEMO_MODE dengan database menampilkan semua akun peran dan catatan reset', async () => {
    demo = true
    const html = renderToStaticMarkup(await MasukPage({ searchParams: Promise.resolve({}) }))
    expect(html).toContain('Mode demo')
    expect(html).toContain('tiap 3 hari')
    for (const u of ['admin', 'sekretaris', 'bendahara', 'gembala'])
      expect(html).toContain(`<code>${u}</code>`)
    expect(html).toContain('demo-lit-light-2026')
  })

  it('mode mock menampilkan akun demo; galat menampilkan pesan', async () => {
    mock = true
    const html = renderToStaticMarkup(
      await MasukPage({ searchParams: Promise.resolve({ galat: '1' }) }),
    )
    expect(html).toContain('Mode demo')
    expect(html).toContain('admin')
    expect(html).toContain('demo-lit-light-2026')
    expect(html).toContain('belum tepat')
  })
})

describe('/admin', () => {
  it('tanpa sesi → ke halaman masuk', async () => {
    getSession.mockResolvedValue(null)
    await expect(AdminHome()).rejects.toThrow('REDIRECT:/admin/masuk')
  })

  it('menampilkan sapaan, profil gereja, dan jadwal', async () => {
    getSession.mockResolvedValue({ user: { name: 'Budi' } })
    getChurchProfile.mockResolvedValue({
      name: 'Gereja Contoh',
      tagline: 'Salam',
      serviceTimes: [{ dayOfWeek: 0, startTime: '07:00', label: 'Ibadah Raya' }],
    })
    const html = renderToStaticMarkup(await AdminHome())
    expect(html).toContain('Shalom, Budi')
    expect(html).toContain('Gereja Contoh')
    expect(html).toContain('Ibadah Raya')
    expect(html).toContain('Minggu, 07.00')
    expect(html).not.toContain('Mode demo')
  })

  it('kartu "Lanjutkan persiapan situs" hanya untuk Admin Gereja sebelum wizard selesai', async () => {
    getSession.mockResolvedValue({ user: { name: 'Budi' } })
    getChurchProfile.mockResolvedValue({ name: 'G', serviceTimes: [], setupStep: 2 })
    const html = renderToStaticMarkup(await AdminHome())
    expect(html).toContain('Lanjutkan persiapan situs')
    expect(html).toContain('2 dari 5 langkah selesai')
    expect(html).toContain('href="/admin/persiapan"')
    getChurchProfile.mockResolvedValue({ name: 'G', serviceTimes: [], setupStep: 5 })
    expect(renderToStaticMarkup(await AdminHome())).not.toContain('Lanjutkan persiapan situs')
    getChurchProfile.mockResolvedValue({ name: 'G', serviceTimes: [], setupStep: 2 })
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(renderToStaticMarkup(await AdminHome())).not.toContain('Lanjutkan persiapan situs')
  })

  it('mode mock menampilkan banner demo; tanpa data gereja menampilkan ajakan', async () => {
    mock = true
    getSession.mockResolvedValue({ user: { name: 'Budi' } })
    getChurchProfile.mockResolvedValue(null)
    const html = renderToStaticMarkup(await AdminHome())
    expect(html).toContain('Mode demo')
    expect(html).toContain('Belum ada data gereja')
  })

  it('Admin Gereja melihat peran dan aktivitas terbaru', async () => {
    getSession.mockResolvedValue({ user: { id: 'u1', name: 'Budi' } })
    getChurchProfile.mockResolvedValue(null)
    listAudit.mockResolvedValue([
      { at: '2026-12-16T10:05:00.000Z', action: 'auth.login', actorUserId: 'u1' },
    ])
    const html = renderToStaticMarkup(await AdminHome())
    expect(html).toContain('Admin Gereja · semua cabang')
    expect(html).toContain('16 Des 2026') // 10:05 UTC = 17.05 WIB
    expect(html).toContain('17.05 WIB')
    expect(html).toContain('auth.login')
    expect(listAudit).toHaveBeenCalledWith(5) // dasbor hanya memuat 5 terakhir
    expect(html).toContain('href="/admin/aktivitas"')
  })

  it('Admin Gereja tanpa MFA diingatkan; dengan MFA ada penanda aktif', async () => {
    getChurchProfile.mockResolvedValue(null)
    getSession.mockResolvedValue({ user: { id: 'u1', name: 'Budi' } })
    const off = renderToStaticMarkup(await AdminHome())
    expect(off).toContain('belum aktif')
    expect(off).toContain('Aktifkan verifikasi 2 langkah')
    getSession.mockResolvedValue({ user: { id: 'u1', name: 'Budi', twoFactorEnabled: true } })
    const on = renderToStaticMarkup(await AdminHome())
    expect(on).not.toContain('Aktifkan verifikasi')
    expect(on).toContain('>aktif<')
  })

  it('admin tanpa aktivitas melihat pesan kosong', async () => {
    getSession.mockResolvedValue({ user: { id: 'u1', name: 'Budi' } })
    getChurchProfile.mockResolvedValue(null)
    const html = renderToStaticMarkup(await AdminHome())
    expect(html).toContain('Belum ada aktivitas tercatat')
  })

  it('peran cabang tidak melihat audit dan tidak memanggil listAudit', async () => {
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    getSession.mockResolvedValue({ user: { id: 'u2', name: 'Sari' } })
    getChurchProfile.mockResolvedValue(null)
    const html = renderToStaticMarkup(await AdminHome())
    expect(html).toContain('Sekretaris · satu cabang')
    expect(html).toContain('Hanya dapat dilihat oleh Admin Gereja')
    expect(listAudit).not.toHaveBeenCalled()
  })

  it('tanpa peran menampilkan ajakan menghubungi admin', async () => {
    getGrants.mockResolvedValue([])
    getSession.mockResolvedValue({ user: { id: 'u3', name: 'Tamu' } })
    getChurchProfile.mockResolvedValue(null)
    const html = renderToStaticMarkup(await AdminHome())
    expect(html).toContain('Belum ada peran')
  })
})
