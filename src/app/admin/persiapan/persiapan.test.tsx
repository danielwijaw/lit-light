import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_CHURCH } from '@/lib/mock/fixtures'

const h = vi.hoisted(() => ({
  Forbidden: class Forbidden extends Error {},
  getSession: vi.fn(),
  getGrants: vi.fn(),
  authorize: vi.fn(),
  getChurchProfile: vi.fn(),
  saveChurchProfile: vi.fn(),
  saveServiceTimes: vi.fn(),
  setSetupStep: vi.fn(),
  recordAudit: vi.fn(),
  updateTag: vi.fn(),
  applyLogoForm: vi.fn(),
  getMedia: vi.fn(),
  storageGet: vi.fn(),
  suggest: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => h.getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => h.getGrants() }))
vi.mock('@/lib/auth/authorize', () => ({
  authorize: (...a: unknown[]) => h.authorize(...a),
  ForbiddenError: h.Forbidden,
}))
vi.mock('@/lib/data/church', () => ({
  getChurchProfile: () => h.getChurchProfile(),
  saveChurchProfile: (...a: unknown[]) => h.saveChurchProfile(...a),
  saveServiceTimes: (...a: unknown[]) => h.saveServiceTimes(...a),
  setSetupStep: (...a: unknown[]) => h.setSetupStep(...a),
}))
vi.mock('@/lib/media/logo', () => ({ applyLogoForm: (...a: unknown[]) => h.applyLogoForm(...a) }))
vi.mock('@/lib/data/media', () => ({ getMedia: (...a: unknown[]) => h.getMedia(...a) }))
vi.mock('@/lib/storage', () => ({
  getStorage: () => ({ get: (...a: unknown[]) => h.storageGet(...a) }),
}))
vi.mock('@/lib/theme/from-logo', () => ({
  suggestThemeFromLogo: (...a: unknown[]) => h.suggest(...a),
}))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => h.recordAudit(e) }))
vi.mock('next/cache', () => ({ updateTag: (t: string) => h.updateTag(t) }))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
}))

import Persiapan from './page'
import { persiapanAction } from './actions'

const church = { ...DEMO_CHURCH, textScale: 'besar', setupStep: 1 }
const render = async (q: Record<string, string> = {}) =>
  renderToStaticMarkup(await Persiapan({ searchParams: Promise.resolve(q) }))
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries({ step: '1', intent: 'next', ...o })) f.set(k, v)
  return f
}

beforeEach(() => {
  for (const f of Object.values(h)) if (typeof f === 'function' && 'mockReset' in f) f.mockReset()
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  h.authorize.mockResolvedValue({})
  h.getChurchProfile.mockResolvedValue(church)
  h.applyLogoForm.mockResolvedValue(null)
})

describe('/admin/persiapan', () => {
  it('tanpa sesi → masuk; bukan Admin → pesan; tanpa gereja → petunjuk', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await render()).toContain('hanya untuk Admin Gereja')
    h.getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    h.getChurchProfile.mockResolvedValue(null)
    expect(await render()).toContain('Belum ada data gereja')
  })
  it('langkah awal mengikuti kemajuan; langkah 1: nama dan kalimat singkat', async () => {
    const html = await render()
    expect(html).toContain('langkah 2 dari 5') // setupStep 1 → lanjut ke langkah 2
    expect(html).toContain('Pilih warna situs gereja')
    const one = await render({ langkah: '1', galat: 'isian' })
    expect(one).toContain('value="Gereja Pelita Kasih (Demo)"')
    expect(one).toContain('Ada isian yang belum tepat')
    expect(one).not.toContain('>Kembali<')
  })
  it('langkah 2: enam kartu warna, pratinjau, kontras, ukuran huruf', async () => {
    const html = await render({ langkah: '2' })
    expect(html.match(/name="theme"/g)).toHaveLength(6)
    expect(html).toMatch(/id="t-laut"[^>]*checked=""/)
    expect(html).toContain('Pelita')
    expect(html).toContain('Bawaan')
    expect(html).toContain('kontras minimal 4,5')
    expect(html).toContain('Sangat besar')
    expect(html).toContain('IBADAH TERDEKAT')
  })
  it('langkah 3: baris jadwal; langkah 4: kontak; langkah 5: tautan keuangan dan Selesai', async () => {
    const three = await render({ langkah: '3' })
    expect(three).toContain('name="t0_label"')
    expect(three).toContain('value="Ibadah Raya I"')
    expect(three).toContain('name="t7_label"')
    const four = await render({ langkah: '4' })
    expect(four).toContain('name="officeWa"')
    const five = await render({ langkah: '5' })
    expect(five).toContain('/admin/keuangan/publik')
    expect(five).toContain('>Selesai<')
    expect(five).toContain('Kembali')
  })
})

describe('logo di wizard awal', () => {
  it('langkah 1 menampilkan isian logo; galat logo tampil; tombol Ambil dari logo di langkah 2', async () => {
    const one = await render({ langkah: '1', galat: 'logo-ukuran' })
    expect(one).toContain('name="logo"')
    expect(one).toContain('maksimal 5 MB')
    const two = await render({ langkah: '2', saran: 'senja' })
    expect(two).toContain('Ambil dari logo')
    expect(two).toContain('Saran dari logo: Senja')
    expect(two).toMatch(/id="t-senja"[^>]*checked=""/)
    expect(await render({ langkah: '2', saran: 'ungu' })).not.toContain('Saran dari logo')
    expect(await render({ langkah: '2', galat: 'warna' })).toContain('nyaris tanpa warna')
    expect(await render({ langkah: '2', galat: 'tanpa-logo' })).toContain('Belum ada logo')
  })
  it('langkah 1: unggahan logo dipanggil; ditolak → tetap di langkah 1 dengan pesan', async () => {
    await expect(persiapanAction(form({ name: 'Baru' }))).rejects.toThrow('langkah=2')
    expect(h.applyLogoForm).toHaveBeenCalledWith(expect.any(FormData), 'u1')
    h.applyLogoForm.mockResolvedValue('penyimpanan')
    await expect(persiapanAction(form({ name: 'Baru' }))).rejects.toThrow(
      'langkah=1&galat=logo-penyimpanan',
    )
    expect(h.saveChurchProfile).toHaveBeenCalledTimes(2) // isian lain tetap tersimpan
    h.applyLogoForm.mockClear()
    await expect(persiapanAction(form({ step: '4' }))).rejects.toThrow('langkah=5')
    expect(h.applyLogoForm).not.toHaveBeenCalled()
  })
  it('Ambil dari logo: menyarankan preset tanpa menyimpan; tanpa logo atau hitam-putih → galat', async () => {
    h.getChurchProfile.mockResolvedValue({ ...church, logoMediaId: 'm1' })
    h.getMedia.mockResolvedValue({ key: 'media/a.webp' })
    h.storageGet.mockResolvedValue({ bytes: new Uint8Array([1]), mime: 'image/webp' })
    h.suggest.mockResolvedValue('zaitun')
    await expect(persiapanAction(form({ step: '2', intent: 'saran' }))).rejects.toThrow(
      'langkah=2&saran=zaitun',
    )
    expect(h.saveChurchProfile).not.toHaveBeenCalled()
    h.suggest.mockResolvedValue(null)
    await expect(persiapanAction(form({ step: '2', intent: 'saran' }))).rejects.toThrow(
      'galat=warna',
    )
    h.getChurchProfile.mockResolvedValue({ ...church, logoMediaId: null })
    await expect(persiapanAction(form({ step: '2', intent: 'saran' }))).rejects.toThrow(
      'galat=tanpa-logo',
    )
    h.getChurchProfile.mockResolvedValue(null)
    await expect(persiapanAction(form({ step: '2', intent: 'saran' }))).rejects.toThrow(
      'galat=tanpa-logo',
    )
  })
})

describe('persiapanAction', () => {
  it('simpan profil (nama), catat kemajuan, buang cache, audit tanpa isi, lanjut', async () => {
    await expect(persiapanAction(form({ name: 'Baru' }))).rejects.toThrow(
      'REDIRECT:/admin/persiapan?langkah=2',
    )
    expect(h.authorize).toHaveBeenCalledWith('user.manage', null)
    expect(h.saveChurchProfile).toHaveBeenCalledWith(expect.objectContaining({ name: 'Baru' }))
    expect(h.setSetupStep).toHaveBeenCalledWith(1)
    expect(h.updateTag).toHaveBeenCalledWith('church')
    expect(h.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'church.setup_step', details: { step: 1 } }),
    )
  })
  it('langkah 3 menyimpan jadwal; jadwal kosong → galat isian', async () => {
    await expect(
      persiapanAction(form({ step: '3', t0_day: '0', t0_time: '08:00', t0_label: 'Raya' })),
    ).rejects.toThrow('langkah=4')
    expect(h.saveServiceTimes).toHaveBeenCalledWith([
      { dayOfWeek: 0, startTime: '08:00', label: 'Raya' },
    ])
    await expect(persiapanAction(form({ step: '3' }))).rejects.toThrow('langkah=3&galat=isian')
  })
  it('isian salah → tetap di langkah, tidak menyimpan; langkah terakhir → dasbor', async () => {
    await expect(persiapanAction(form({ name: '' }))).rejects.toThrow('langkah=1&galat=isian')
    expect(h.saveChurchProfile).not.toHaveBeenCalled()
    await expect(persiapanAction(form({ step: '5' }))).rejects.toThrow(
      'REDIRECT:/admin?ok=persiapan',
    )
  })
  it('kembali tidak menyimpan; keluar menyimpan lalu ke dasbor', async () => {
    await expect(persiapanAction(form({ step: '3', intent: 'prev' }))).rejects.toThrow('langkah=2')
    expect(h.saveChurchProfile).not.toHaveBeenCalled()
    await expect(persiapanAction(form({ intent: 'exit', name: 'X' }))).rejects.toThrow(
      'REDIRECT:/admin',
    )
    expect(h.setSetupStep).toHaveBeenCalledWith(1)
  })
  it('galat: tanpa sesi, tanpa izin, tanpa gereja, galat tak terduga', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(persiapanAction(form({}))).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(persiapanAction(form({}))).rejects.toThrow('galat=izin')
    h.authorize.mockRejectedValue(new Error('DB mati'))
    await expect(persiapanAction(form({}))).rejects.toThrow('DB mati')
    h.authorize.mockResolvedValue({})
    h.getChurchProfile.mockResolvedValue(null)
    await expect(persiapanAction(form({}))).rejects.toThrow('galat=isian')
  })
})
