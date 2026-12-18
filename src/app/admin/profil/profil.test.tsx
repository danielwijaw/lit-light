import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  Forbidden: class Forbidden extends Error {},
  getSession: vi.fn(),
  getGrants: vi.fn(),
  authorize: vi.fn(),
  saveChurchProfile: vi.fn(),
  getChurchProfile: vi.fn(),
  recordAudit: vi.fn(),
  updateTag: vi.fn(),
  applyLogoForm: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => h.getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: (...a: unknown[]) => h.getGrants(...a) }))
vi.mock('@/lib/auth/authorize', () => ({
  authorize: (...a: unknown[]) => h.authorize(...a),
  ForbiddenError: h.Forbidden,
}))
vi.mock('@/lib/data/church', () => ({
  saveChurchProfile: (...a: unknown[]) => h.saveChurchProfile(...a),
  getChurchProfile: () => h.getChurchProfile(),
}))
vi.mock('@/lib/media/logo', () => ({ applyLogoForm: (...a: unknown[]) => h.applyLogoForm(...a) }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => h.recordAudit(e) }))
vi.mock('next/cache', () => ({ updateTag: (t: string) => h.updateTag(t) }))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
}))

import ProfilPage from './page'
import { saveChurchProfileAction } from './actions'

const INPUT = {
  name: 'GKI Contoh',
  tagline: 'Salam',
  city: 'Bogor',
  address: 'Jl. Contoh 1',
  officeHours: 'Sen–Jum',
  officeWa: '081234567890',
  greeterName: 'Bu Sari',
  theme: 'laut',
  textScale: 'besar',
}
const form = (o: Record<string, unknown> = INPUT) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, String(v))
  return f
}
const admin = [{ role: 'church_admin', branchId: null }]

beforeEach(() => {
  for (const [k, m] of Object.entries(h))
    if (k !== 'Forbidden') (m as ReturnType<typeof vi.fn>).mockReset()
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.getGrants.mockResolvedValue(admin)
  h.applyLogoForm.mockResolvedValue(null)
  h.getChurchProfile.mockResolvedValue({ ...INPUT, officeWa: '6281234567890', logoMediaId: null })
})

describe('saveChurchProfileAction', () => {
  it('tanpa sesi → masuk; tanpa izin → galat izin; galat lain dilempar', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(saveChurchProfileAction(form())).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(saveChurchProfileAction(form())).rejects.toThrow('galat=izin')
    h.authorize.mockRejectedValue(new Error('db'))
    await expect(saveChurchProfileAction(form())).rejects.toThrow('db')
    expect(h.saveChurchProfile).not.toHaveBeenCalled()
  })
  it('isian tidak valid ditolak', async () => {
    await expect(saveChurchProfileAction(form({ ...INPUT, theme: 'ungu' }))).rejects.toThrow(
      'galat=isian',
    )
    expect(h.saveChurchProfile).not.toHaveBeenCalled()
  })
  it('menyimpan, membatalkan cache tema, dan audit hanya memuat tema (tanpa data pribadi)', async () => {
    await expect(saveChurchProfileAction(form())).rejects.toThrow('ok=1')
    expect(h.authorize).toHaveBeenCalledWith('user.manage', null)
    expect(h.saveChurchProfile).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'GKI Contoh', officeWa: '6281234567890', theme: 'laut' }),
    )
    expect(h.updateTag).toHaveBeenCalledWith('church')
    expect(h.updateTag).toHaveBeenCalledWith('home')
    expect(h.applyLogoForm).toHaveBeenCalledWith(expect.any(FormData), 'u1')
    const e = h.recordAudit.mock.calls[0]![0]
    expect(e.action).toMatch(/^[a-z]+(\.[a-z_]+)+$/)
    expect(e).toMatchObject({ actorUserId: 'u1', details: { theme: 'laut' } })
  })
})

describe('logo di formulir profil', () => {
  it('unggahan ditolak → profil tetap tersimpan, pesan galat logo tampil', async () => {
    h.applyLogoForm.mockResolvedValue('format')
    await expect(saveChurchProfileAction(form())).rejects.toThrow('galat=logo-format')
    expect(h.saveChurchProfile).toHaveBeenCalled()
    const html = renderToStaticMarkup(
      await ProfilPage({ searchParams: Promise.resolve({ galat: 'logo-format' }) }),
    )
    expect(html).toContain('SVG tidak diterima')
    expect(html).toContain('name="logo"')
    expect(html).not.toContain('name="logoRemove"') // belum ada logo unggahan
  })
  it('dengan logo unggahan: pratinjau dan pilihan kembali ke lambang pelita', async () => {
    h.getChurchProfile.mockResolvedValue({
      ...INPUT,
      officeWa: '6281234567890',
      logoMediaId: '11111111-1111-4111-8111-111111111111',
    })
    const html = renderToStaticMarkup(await ProfilPage({ searchParams: Promise.resolve({}) }))
    expect(html).toContain('src="/media/11111111-1111-4111-8111-111111111111"')
    expect(html).toContain('name="logoRemove"')
  })
})

describe('halaman profil gereja', () => {
  const page = async (sp = {}) =>
    renderToStaticMarkup(await ProfilPage({ searchParams: Promise.resolve(sp) }))
  it('tanpa sesi → masuk', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(ProfilPage({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      'REDIRECT:/admin/masuk',
    )
  })
  it('hanya Admin Gereja', async () => {
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await page()).toContain('hanya untuk Admin Gereja')
  })
  it('tanpa data gereja → petunjuk', async () => {
    h.getChurchProfile.mockResolvedValue(null)
    expect(await page()).toContain('Belum ada data gereja')
  })
  it('menampilkan nilai sekarang, pilihan 6 warna, pesan tersimpan dan galat', async () => {
    const html = await page({ ok: '1' })
    expect(html).toContain('value="Bogor"')
    expect(html).toContain('<option value="laut" selected="">Laut</option>')
    expect(html.match(/<option /g)).toHaveLength(9) // 6 warna + 3 ukuran huruf
    expect(html).toContain('Ukuran huruf bawaan')
    expect(html).toContain('Tersimpan')
    expect(await page({ galat: 'izin' })).toContain('tidak punya izin')
    expect(await page({ galat: 'isian' })).toContain('belum valid')
  })
})
