import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_WELCOME } from '@/lib/guests/welcome'

const h = vi.hoisted(() => ({
  Forbidden: class Forbidden extends Error {},
  getSession: vi.fn(),
  getGrants: vi.fn(),
  authorize: vi.fn(),
  getWelcome: vi.fn(),
  saveWelcome: vi.fn(),
  uploadImage: vi.fn(),
  recordAudit: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => h.getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: (...a: unknown[]) => h.getGrants(...a) }))
vi.mock('@/lib/auth/authorize', () => ({
  authorize: (...a: unknown[]) => h.authorize(...a),
  ForbiddenError: h.Forbidden,
}))
vi.mock('@/lib/data/welcome', () => ({
  getWelcome: () => h.getWelcome(),
  saveWelcome: (...a: unknown[]) => h.saveWelcome(...a),
}))
vi.mock('@/lib/media/upload', async (orig) => ({
  ...(await orig<typeof import('@/lib/media/upload')>()),
  uploadImage: (...a: unknown[]) => h.uploadImage(...a),
}))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => h.recordAudit(e) }))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
}))

import SambutanPage from './page'
import { saveWelcomeAction } from './actions'

const ID = '11111111-1111-4111-8111-111111111111'
const photo = { mediaId: ID, width: 800, height: 600, alt: 'Lama' }
const form = (o: Record<string, string> = {}) => {
  const f = new FormData()
  for (const [k, v] of Object.entries({ style: 'Pujian', waContact: '081234567890', ...o }))
    f.set(k, v)
  return f
}
const render = async (q: Record<string, string> = {}) =>
  renderToStaticMarkup(await SambutanPage({ searchParams: Promise.resolve(q) }))

beforeEach(() => {
  for (const [k, m] of Object.entries(h))
    if (k !== 'Forbidden') (m as ReturnType<typeof vi.fn>).mockReset()
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  h.getWelcome.mockResolvedValue(DEFAULT_WELCOME)
})

describe('saveWelcomeAction', () => {
  it('tanpa sesi → masuk; tanpa izin → galat izin; galat lain dilempar', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(saveWelcomeAction(form())).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(saveWelcomeAction(form())).rejects.toThrow('galat=izin')
    h.authorize.mockRejectedValue(new Error('DB mati'))
    await expect(saveWelcomeAction(form())).rejects.toThrow('DB mati')
    expect(h.saveWelcome).not.toHaveBeenCalled()
  })
  it('Admin Gereja saja (user.manage, seluruh gereja); simpan lalu audit tanpa isi', async () => {
    await expect(saveWelcomeAction(form())).rejects.toThrow('ok=1')
    expect(h.authorize).toHaveBeenCalledWith('user.manage', null)
    expect(h.saveWelcome).toHaveBeenCalledWith(
      expect.objectContaining({ style: 'Pujian', waContact: '6281234567890', photo: null }),
    )
    expect(h.recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'welcome.saved',
      targetType: 'church',
    })
  })
  it('isian tidak valid → galat isian, tidak menyimpan', async () => {
    await expect(saveWelcomeAction(form({ waContact: '123' }))).rejects.toThrow('galat=isian')
    expect(h.saveWelcome).not.toHaveBeenCalled()
  })
  it('foto lama dipertahankan; deskripsi bisa diubah; buang foto melepasnya', async () => {
    h.getWelcome.mockResolvedValue({ ...DEFAULT_WELCOME, photo })
    await expect(saveWelcomeAction(form({ photoAlt: ' Baru ' }))).rejects.toThrow('ok=1')
    expect(h.saveWelcome.mock.calls.at(-1)![0].photo).toEqual({ ...photo, alt: 'Baru' })
    await expect(saveWelcomeAction(form({ photoRemove: 'on' }))).rejects.toThrow('ok=1')
    expect(h.saveWelcome.mock.calls.at(-1)![0].photo).toBeNull()
    expect(h.uploadImage).not.toHaveBeenCalled()
  })
  it('foto baru: diunggah, menggantikan yang lama, deskripsi wajib', async () => {
    h.getWelcome.mockResolvedValue({ ...DEFAULT_WELCOME, photo })
    h.uploadImage.mockResolvedValue({ ok: true, id: ID.replace('1', '2'), width: 10, height: 20 })
    const f = form({ photoAlt: 'Penyambut' })
    f.set('photoFile', new File(['x'], 'foto.png'))
    await expect(saveWelcomeAction(f)).rejects.toThrow('ok=1')
    expect(h.uploadImage).toHaveBeenCalledWith(expect.any(File), 'photo', 'u1')
    expect(h.saveWelcome.mock.calls.at(-1)![0].photo).toEqual({
      mediaId: ID.replace('1', '2'),
      width: 10,
      height: 20,
      alt: 'Penyambut',
    })
    const noAlt = form()
    noAlt.set('photoFile', new File(['x'], 'foto.png'))
    await expect(saveWelcomeAction(noAlt)).rejects.toThrow('galat=isian')
  })
  it('foto ditolak → isian lain tersimpan, foto lama tetap, galat foto', async () => {
    h.getWelcome.mockResolvedValue({ ...DEFAULT_WELCOME, photo })
    h.uploadImage.mockResolvedValue({ ok: false, error: 'ukuran' })
    const f = form({ photoAlt: 'Lama' })
    f.set('photoFile', new File(['x'], 'foto.png'))
    await expect(saveWelcomeAction(f)).rejects.toThrow('galat=foto-ukuran')
    expect(h.saveWelcome.mock.calls.at(-1)![0].photo).toMatchObject({ mediaId: ID })
  })
})

describe('/admin/sambutan', () => {
  it('tanpa sesi → masuk; bukan Admin Gereja → pesan, tanpa formulir', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    const html = await render()
    expect(html).toContain('hanya untuk Admin Gereja')
    expect(html).not.toContain('<form')
  })
  it('formulir: semua jawaban, tanpa foto → "Pilih foto"; status & galat', async () => {
    const html = await render({ ok: '1' })
    expect(html).toContain('name="style"')
    expect(html).toContain('name="waContact"')
    expect(html).toContain('Pilih foto')
    expect(html).not.toContain('Buang foto ini')
    expect(html).toContain('Tersimpan')
    for (const [k, t] of [
      ['izin', 'tidak punya izin'],
      ['isian', 'Isian belum valid'],
      ['foto-format', 'SVG tidak diterima'],
      ['foto-ukuran', 'maksimal 5 MB'],
      ['foto-penyimpanan', 'belum disiapkan'],
      ['aneh', 'Terjadi kesalahan'],
    ])
      expect(await render({ galat: k })).toContain(t)
  })
  it('dengan foto: pratinjau, deskripsi, ganti & buang', async () => {
    h.getWelcome.mockResolvedValue({ ...DEFAULT_WELCOME, photo })
    const html = await render()
    expect(html).toContain(`src="/media/${ID}"`)
    expect(html).toContain('value="Lama"')
    expect(html).toContain('Ganti foto')
    expect(html).toContain('Buang foto ini')
  })
})
