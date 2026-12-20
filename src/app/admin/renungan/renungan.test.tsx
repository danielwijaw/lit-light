import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const updateTag = vi.fn()
const data = {
  listDevotionals: vi.fn(),
  getDevotional: vi.fn(),
  createDevotional: vi.fn(),
  updateDevotional: vi.fn(),
  deleteDevotional: vi.fn(),
}
vi.mock('next/cache', () => ({ updateTag: (...a: unknown[]) => updateTag(...a) }))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/devotionals', () => ({
  listDevotionals: (...a: unknown[]) => data.listDevotionals(...a),
  getDevotional: (...a: unknown[]) => data.getDevotional(...a),
  createDevotional: (...a: unknown[]) => data.createDevotional(...a),
  updateDevotional: (...a: unknown[]) => data.updateDevotional(...a),
  deleteDevotional: (...a: unknown[]) => data.deleteDevotional(...a),
}))
const upload = vi.hoisted(() => ({ uploadImage: vi.fn() }))
vi.mock('@/lib/media/upload', async (orig) => ({
  ...(await orig<typeof import('@/lib/media/upload')>()),
  uploadImage: (...a: unknown[]) => upload.uploadImage(...a),
}))
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

import { ForbiddenError } from '@/lib/auth/authorize'
import { deleteDevotionalAction, saveDevotionalAction } from './actions'
import SuntingRenungan from './[id]/page'
import KelolaRenungan from './page'
import BaruRenungan from './baru/page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const valid = (o: Record<string, string> = {}) =>
  form({
    title: 'Judul',
    publishOn: '2026-12-20',
    verseRef: '',
    verseQuote: '',
    verseAttribution: '',
    body: '',
    author: '',
    status: 'terbit',
    scope: 'branch',
    ...o,
  })
const dev = (o = {}) => ({
  id: ID,
  branchId: 'b1',
  title: 'Judul',
  publishOn: '2026-12-20',
  verseRef: '',
  verseQuote: '',
  verseAttribution: '',
  body: '',
  author: '',
  status: 'terbit',
  ...o,
})
const list = async (q = {}) =>
  renderToStaticMarkup(await KelolaRenungan({ searchParams: Promise.resolve(q) }))
const fresh = async (q = {}) =>
  renderToStaticMarkup(await BaruRenungan({ searchParams: Promise.resolve(q) }))
const edit = async (id = ID, q = {}) =>
  renderToStaticMarkup(
    await SuntingRenungan({ params: Promise.resolve({ id }), searchParams: Promise.resolve(q) }),
  )

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    updateTag,
    ...Object.values(data),
    upload.uploadImage,
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
  authorize.mockResolvedValue({})
  data.listDevotionals.mockResolvedValue([])
})

describe('saveDevotionalAction', () => {
  it('baru: cabang sendiri → simpan → buang cache → audit tanpa isi', async () => {
    data.createDevotional.mockResolvedValue(ID)
    await expect(saveDevotionalAction(valid())).rejects.toThrow(
      'REDIRECT:/admin/renungan?ok=dibuat',
    )
    expect(authorize).toHaveBeenCalledWith('announcement.write', 'b1')
    expect(data.createDevotional).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ title: 'Judul' }),
      null,
    )
    expect(updateTag).toHaveBeenCalledWith('devotionals')
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'devotional.created',
      targetType: 'devotional',
      targetId: ID,
      branchId: 'b1',
      details: { status: 'terbit', photo: 'same' },
    })
  })
  it('seluruh gereja memakai branchId null (hanya Admin Gereja lolos)', async () => {
    data.createDevotional.mockResolvedValue(ID)
    await expect(saveDevotionalAction(valid({ scope: 'church' }))).rejects.toThrow('ok=dibuat')
    expect(authorize).toHaveBeenCalledWith('announcement.write', null)
    expect(data.createDevotional).toHaveBeenCalledWith(null, expect.anything(), null)
    authorize.mockRejectedValue(new ForbiddenError('announcement.write'))
    await expect(saveDevotionalAction(valid({ scope: 'church' }))).rejects.toThrow('galat=izin')
  })
  it('ubah: cakupan mengikuti data lama; renungan cabang lain ditolak', async () => {
    data.getDevotional.mockResolvedValue(dev())
    data.updateDevotional.mockResolvedValue(true)
    await expect(saveDevotionalAction(valid({ id: ID, scope: 'church' }))).rejects.toThrow(
      'ok=diubah',
    )
    expect(authorize).toHaveBeenCalledWith('announcement.write', 'b1')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'devotional.updated' }),
    )
    data.getDevotional.mockResolvedValue(dev({ branchId: 'b2' }))
    await expect(saveDevotionalAction(valid({ id: ID }))).rejects.toThrow('galat=isian')
    data.getDevotional.mockResolvedValue(null)
    await expect(saveDevotionalAction(valid({ id: ID }))).rejects.toThrow('galat=isian')
    data.getDevotional.mockResolvedValue(dev())
    data.updateDevotional.mockResolvedValue(false)
    await expect(saveDevotionalAction(valid({ id: ID }))).rejects.toThrow('galat=isian')
  })
  it('isian tak sah, id tak sah, tanpa sesi, tanpa cabang', async () => {
    await expect(saveDevotionalAction(valid({ title: '' }))).rejects.toThrow(
      '/admin/renungan/baru?galat=isian',
    )
    await expect(saveDevotionalAction(valid({ id: 'x' }))).rejects.toThrow('galat=isian')
    expect(data.createDevotional).not.toHaveBeenCalled()
    getGrants.mockResolvedValue([])
    await expect(saveDevotionalAction(valid())).rejects.toThrow('galat=izin')
    getSession.mockResolvedValue(null)
    await expect(saveDevotionalAction(valid())).rejects.toThrow('REDIRECT:/admin/masuk')
    authorize.mockRejectedValue(new Error('DB mati'))
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    await expect(saveDevotionalAction(valid())).rejects.toThrow('DB mati')
  })
})

describe('foto renungan (12b)', () => {
  const png = () => new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' })
  const withPhoto = (o: Record<string, string> = {}, file: File | null = png()) => {
    const f = valid(o)
    if (file) f.set('photoFile', file)
    return f
  }
  const image = { mediaId: 'mm', width: 800, height: 600, alt: 'Lama' }

  it('baru + foto: diunggah sebagai foto, deskripsi ikut, audit hanya penanda', async () => {
    data.createDevotional.mockResolvedValue(ID)
    upload.uploadImage.mockResolvedValue({ ok: true, id: 'mm', width: 800, height: 600 })
    await expect(
      saveDevotionalAction(withPhoto({ photoAlt: ' Jemaat bernyanyi ' })),
    ).rejects.toThrow('ok=dibuat')
    expect(upload.uploadImage).toHaveBeenCalledWith(expect.any(File), 'photo', 'u1')
    expect(data.createDevotional).toHaveBeenCalledWith('b1', expect.anything(), {
      mediaId: 'mm',
      width: 800,
      height: 600,
      alt: 'Jemaat bernyanyi',
    })
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ details: { status: 'terbit', photo: 'set' } }),
    )
    expect(JSON.stringify(recordAudit.mock.calls)).not.toContain('Jemaat bernyanyi')
  })
  it('foto tanpa deskripsi ditolak sebelum menyimpan apa pun', async () => {
    await expect(saveDevotionalAction(withPhoto())).rejects.toThrow('galat=fotoalt')
    expect(upload.uploadImage).not.toHaveBeenCalled()
    expect(data.createDevotional).not.toHaveBeenCalled()
  })
  it('unggahan ditolak: teks tetap tersimpan tanpa foto, pesan galat foto', async () => {
    data.createDevotional.mockResolvedValue(ID)
    upload.uploadImage.mockResolvedValue({ ok: false, error: 'ukuran' })
    await expect(saveDevotionalAction(withPhoto({ photoAlt: 'x' }))).rejects.toThrow(
      'galat=foto-ukuran',
    )
    expect(data.createDevotional).toHaveBeenCalledWith('b1', expect.anything(), null)
  })
  it('ubah: tanpa berkas = foto dibiarkan; buang = null; ganti deskripsi saja = berkas lama dipertahankan; berkas baru = ganti', async () => {
    data.getDevotional.mockResolvedValue(dev({ image }))
    data.updateDevotional.mockResolvedValue(true)
    const upd = () => data.updateDevotional.mock.calls.at(-1)![2]
    await expect(saveDevotionalAction(valid({ id: ID }))).rejects.toThrow('ok=diubah')
    expect(upd()).toBeUndefined()
    await expect(saveDevotionalAction(valid({ id: ID, photoRemove: 'on' }))).rejects.toThrow(
      'ok=diubah',
    )
    expect(upd()).toBeNull()
    await expect(saveDevotionalAction(valid({ id: ID, photoAlt: 'Baru' }))).rejects.toThrow(
      'ok=diubah',
    )
    expect(upd()).toEqual({ ...image, alt: 'Baru' })
    await expect(saveDevotionalAction(valid({ id: ID, photoAlt: 'Lama' }))).rejects.toThrow(
      'ok=diubah',
    )
    expect(upd()).toBeUndefined()
    upload.uploadImage.mockResolvedValue({ ok: true, id: 'baru', width: 10, height: 20 })
    await expect(saveDevotionalAction(withPhoto({ id: ID, photoAlt: 'Ganti' }))).rejects.toThrow(
      'ok=diubah',
    )
    expect(upd()).toEqual({ mediaId: 'baru', width: 10, height: 20, alt: 'Ganti' })
    expect(recordAudit).toHaveBeenLastCalledWith(
      expect.objectContaining({ details: { status: 'terbit', photo: 'set' } }),
    )
  })
  it('unggahan ditolak saat ubah: kembali ke halaman sunting dengan pesan', async () => {
    data.getDevotional.mockResolvedValue(dev({ image }))
    data.updateDevotional.mockResolvedValue(true)
    upload.uploadImage.mockResolvedValue({ ok: false, error: 'format' })
    await expect(saveDevotionalAction(withPhoto({ id: ID, photoAlt: 'x' }))).rejects.toThrow(
      `/admin/renungan/${ID}?galat=foto-format`,
    )
  })
  it('formulir: foto lama + buang/ganti; tanpa foto hanya pilih; pesan galat foto di halaman', async () => {
    data.getDevotional.mockResolvedValue(dev({ image }))
    const html = await edit(ID, { galat: 'foto-ukuran' })
    expect(html).toContain('src="/media/mm"')
    expect(html).toContain('alt="Lama"')
    expect(html).toContain('name="photoRemove"')
    expect(html).toContain('Ganti foto')
    expect(html).toContain('maksimal 5 MB')
    data.getDevotional.mockResolvedValue(dev())
    const plain = await edit()
    expect(plain).toContain('Pilih foto')
    expect(plain).not.toContain('photoRemove')
    expect(await list({ galat: 'fotoalt' })).toContain('wajib diberi deskripsi')
  })
})

describe('deleteDevotionalAction', () => {
  it('hapus → buang cache → audit; renungan asing/tak ada ditolak', async () => {
    data.getDevotional.mockResolvedValue(dev())
    data.deleteDevotional.mockResolvedValue(true)
    await expect(deleteDevotionalAction(form({ id: ID }))).rejects.toThrow('ok=dihapus')
    expect(updateTag).toHaveBeenCalledWith('devotionals')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'devotional.deleted' }),
    )
    data.getDevotional.mockResolvedValue(dev({ branchId: 'b2' }))
    await expect(deleteDevotionalAction(form({ id: ID }))).rejects.toThrow('galat=isian')
    await expect(deleteDevotionalAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
    data.getDevotional.mockResolvedValue(dev())
    authorize.mockRejectedValue(new ForbiddenError('announcement.write'))
    await expect(deleteDevotionalAction(form({ id: ID }))).rejects.toThrow('galat=izin')
    getSession.mockResolvedValue(null)
    await expect(deleteDevotionalAction(form({ id: ID }))).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('halaman admin renungan', () => {
  it('daftar: status, terjadwal, seluruh gereja; formulir baru; pesan', async () => {
    data.listDevotionals.mockResolvedValue([
      dev({ id: 'a', title: 'Draf Satu', status: 'draf' }),
      dev({ id: 'b', title: 'Esok', publishOn: '2999-01-01' }),
      dev({ id: 'c', title: 'Umum', branchId: null, publishOn: '2000-01-01' }),
    ])
    const html = await list({ ok: 'dibuat', galat: 'izin' })
    expect(html).toContain('Draf Satu')
    expect(html).toContain('Terjadwal')
    expect(html).toContain('seluruh gereja')
    expect(html).toContain('href="/admin/renungan/a"')
    expect(html).toContain('Renungan disimpan.')
    expect(html).toContain('belum diizinkan')
    expect(html).toContain('href="/admin/renungan/baru"')
    data.listDevotionals.mockResolvedValue([])
    expect(await list()).toContain('Belum ada renungan')
  })
  it('daftar: tanpa izin → pesan; tanpa sesi → masuk', async () => {
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await list()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(list()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('sunting: formulir terisi + hapus; 404; tanpa izin', async () => {
    data.getDevotional.mockResolvedValue(dev({ title: 'Terisi' }))
    const html = await edit(ID, { galat: 'isian' })
    expect(html).toContain('value="Terisi"')
    expect(html).toContain('Hapus renungan')
    expect(html).toContain('Isian belum tepat')
    await expect(edit('x')).rejects.toThrow('NOT_FOUND')
    data.getDevotional.mockResolvedValue(dev({ branchId: 'b2' }))
    await expect(edit()).rejects.toThrow('NOT_FOUND')
    data.getDevotional.mockResolvedValue(dev())
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await edit()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(edit()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('halaman /baru renungan', () => {
  it('formulir kosong dalam kerangka admin, pesan galat, tanpa izin, tanpa sesi', async () => {
    const html = await fresh({ galat: 'izin' })
    expect(html).toContain('Renungan baru')
    expect(html).toContain('name="title"')
    expect(html).toContain('href="/admin/renungan"')
    expect(html).toContain('belum diizinkan')
    expect(html).not.toContain('Seluruh gereja</option>')
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    expect(await fresh()).toContain('Seluruh gereja</option>')
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await fresh()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(fresh()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})
