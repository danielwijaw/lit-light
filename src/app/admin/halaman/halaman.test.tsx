import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { newBlock } from '@/blocks/registry'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const updateTag = vi.fn()
const pages = {
  listPages: vi.fn(),
  getPage: vi.fn(),
  createPage: vi.fn(),
  savePageDraft: vi.fn(),
  publishPage: vi.fn(),
  unpublishPage: vi.fn(),
  deletePage: vi.fn(),
}
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/pages', () => ({
  listPages: (...a: unknown[]) => pages.listPages(...a),
  getPage: (...a: unknown[]) => pages.getPage(...a),
  createPage: (...a: unknown[]) => pages.createPage(...a),
  savePageDraft: (...a: unknown[]) => pages.savePageDraft(...a),
  publishPage: (...a: unknown[]) => pages.publishPage(...a),
  unpublishPage: (...a: unknown[]) => pages.unpublishPage(...a),
  deletePage: (...a: unknown[]) => pages.deletePage(...a),
}))
const uploadImage = vi.fn()
vi.mock('@/lib/media/upload', async (orig) => ({
  ...(await orig<typeof import('@/lib/media/upload')>()),
  uploadImage: (...a: unknown[]) => uploadImage(...a),
}))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
vi.mock('next/cache', () => ({ updateTag: (t: string) => updateTag(t) }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

import { ForbiddenError } from '@/lib/auth/authorize'
import { createPageAction, savePageAction } from './actions'
import DaftarHalaman from './page'
import HalamanBaru from './baru/page'
import SuntingHalaman from './[id]/page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const page = (o = {}) => ({
  id: ID,
  branchId: 'b1',
  slug: 'natal',
  title: 'Natal',
  template: 'kosong',
  draft: [newBlock('text', { heading: 'H', body: 'B' })],
  published: null,
  publishedTitle: null,
  publishedAt: null,
  showInMenu: false,
  menuOrder: 0,
  ...o,
})
const baruRender = async (q = {}) =>
  renderToStaticMarkup(await HalamanBaru({ searchParams: Promise.resolve(q) }))
const listRender = async (q = {}) =>
  renderToStaticMarkup(await DaftarHalaman({ searchParams: Promise.resolve(q) }))
const editRender = async (id = ID, q = {}) =>
  renderToStaticMarkup(
    await SuntingHalaman({ params: Promise.resolve({ id }), searchParams: Promise.resolve(q) }),
  )
const textForm = (extra: Record<string, string> = {}) =>
  form({
    id: ID,
    title: 'Natal',
    count: '1',
    b0_type: 'text',
    b0_id: 'blk1',
    b0_heading: 'H',
    b0_body: 'B',
    ...extra,
  })

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    updateTag,
    ...Object.values(pages),
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  authorize.mockResolvedValue({})
  pages.listPages.mockResolvedValue([])
  pages.getPage.mockResolvedValue(page())
  pages.createPage.mockResolvedValue(ID)
})

describe('/admin/halaman', () => {
  it('tanpa sesi → masuk; tanpa izin → pesan', async () => {
    getSession.mockResolvedValue(null)
    await expect(listRender()).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await listRender()).toContain('belum diizinkan')
    expect(pages.listPages).not.toHaveBeenCalled()
  })
  it('kosong, daftar dengan status, template, opsi seluruh gereja hanya Admin', async () => {
    expect(await listRender()).toContain('Belum ada halaman')
    pages.listPages.mockResolvedValue([
      page({ showInMenu: true, publishedAt: 'x' }),
      page({ id: 'p2', title: 'Gereja', branchId: null }),
    ])
    const html = await listRender({ ok: 'dihapus', galat: 'alamat' })
    expect(html).toContain('Terbit')
    expect(html).toContain('Di menu')
    expect(html).toContain('Seluruh gereja')
    expect(html).toContain('href="/admin/halaman/baru"')
    expect(html).toContain('Halaman dihapus')
    expect(html).toContain('sudah dipakai')
    expect(await listRender({ galat: 'x' })).toContain('Terjadi kesalahan')
  })
})

describe('/admin/halaman/[id]', () => {
  it('id salah atau halaman tak ada → 404; tanpa izin → pesan', async () => {
    await expect(editRender('bukan-uuid')).rejects.toThrow('NOT_FOUND')
    pages.getPage.mockResolvedValue(null)
    await expect(editRender()).rejects.toThrow('NOT_FOUND')
    pages.getPage.mockResolvedValue(page())
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await editRender()).toContain('belum diizinkan')
  })
  it('tanpa sesi → masuk', async () => {
    getSession.mockResolvedValue(null)
    await expect(editRender()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('menampilkan blok, tombol operasi, penerbitan; blok belum lengkap ditandai', async () => {
    pages.getPage.mockResolvedValue(
      page({
        publishedAt: 'x',
        showInMenu: true,
        draft: [newBlock('text', { heading: 'H', body: 'B' }), newBlock('whatsapp')],
      }),
    )
    const html = await editRender(ID, { ok: 'terbit', galat: 'lengkap' })
    expect(html).toContain('value="pick:0"')
    expect(html).toContain('Tombol WhatsApp')
    expect(html).toContain('belum lengkap')
    expect(html).toContain('name="b1_wa"')
    expect(html).toContain('Ubah: Teks')
    expect(html).toContain('aria-label="Pratinjau"')
    expect(html).toContain('Tampilan HP')
    expect(html).toContain('Batalkan</a>')
    expect(html).toContain('value="add:faq"')
    expect(html).toContain('value="up:1"')
    expect(html).toContain('Terbitkan perubahan')
    expect(html).toContain('Batalkan terbit')
    expect(html).toContain('href="/natal"')
    expect(html).toContain('Sudah terbit')
    expect(html).toContain('Draf tersimpan, tetapi belum bisa diterbitkan')
    expect(await editRender(ID, { ok: 'x', galat: 'x' })).toContain('Terjadi kesalahan')
  })
  it('pengkhotbah (page.edit saja) tanpa tombol terbit/hapus', async () => {
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    const html = await editRender()
    expect(html).toContain('Simpan draf')
    expect(html).not.toContain('Terbitkan')
    expect(html).not.toContain('Hapus halaman')
  })
})

describe('createPageAction', () => {
  const ok = { title: 'Tentang Kami', template: 'tentang', slug: '', scope: 'branch' }
  it('membuat dari template dengan alamat otomatis, lalu ke editor', async () => {
    await expect(createPageAction(form(ok))).rejects.toThrow(`REDIRECT:/admin/halaman/${ID}`)
    expect(authorize).toHaveBeenCalledWith('page.edit', 'b1')
    expect(pages.createPage).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'tentang-kami', branchId: 'b1', template: 'tentang' }),
    )
    expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'page.created' }))
  })
  it('seluruh gereja → branchId null; alamat kosong dan judul simbol → alamat template', async () => {
    await expect(
      createPageAction(form({ ...ok, scope: 'church', title: '!!!', template: 'jadwal' })),
    ).rejects.toThrow('REDIRECT:/admin/halaman/')
    expect(authorize).toHaveBeenCalledWith('page.edit', null)
    expect(pages.createPage).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'jadwal-lokasi', branchId: null }),
    )
  })
  it('galat: tanpa sesi, isian, alamat terlarang/terpakai, tanpa cabang/izin', async () => {
    getSession.mockResolvedValue(null)
    await expect(createPageAction(form(ok))).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    await expect(createPageAction(form({ ...ok, title: '' }))).rejects.toThrow('galat=isian')
    await expect(createPageAction(form({ ...ok, template: 'asing' }))).rejects.toThrow(
      'galat=isian',
    )
    await expect(createPageAction(form({ ...ok, slug: 'admin' }))).rejects.toThrow('galat=alamat')
    pages.createPage.mockResolvedValue('slug_taken')
    await expect(createPageAction(form(ok))).rejects.toThrow('galat=alamat')
    getGrants.mockResolvedValue([])
    await expect(createPageAction(form(ok))).rejects.toThrow('galat=izin')
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    authorize.mockRejectedValue(new ForbiddenError('page.edit'))
    await expect(createPageAction(form({ ...ok, scope: 'church' }))).rejects.toThrow('galat=izin')
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(createPageAction(form(ok))).rejects.toThrow('DB mati')
  })
})

describe('savePageAction', () => {
  it('simpan draf: judul, menu, urutan, blok; audit; tanpa buang cache', async () => {
    await expect(
      savePageAction(textForm({ intent: 'save', showInMenu: 'on', menuOrder: '3' })),
    ).rejects.toThrow('ok=draf')
    expect(authorize).toHaveBeenCalledWith('page.edit', 'b1')
    expect(pages.savePageDraft).toHaveBeenCalledWith(
      ID,
      expect.objectContaining({ title: 'Natal', showInMenu: true, menuOrder: 3 }),
    )
    expect(pages.publishPage).not.toHaveBeenCalled()
    expect(updateTag).not.toHaveBeenCalled()
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'page.draft_saved' }),
    )
  })
  it('operasi blok: tambah dan pindah menyimpan draf tanpa audit draf', async () => {
    await expect(savePageAction(textForm({ op: 'add:faq' }))).rejects.toThrow('ok=draf')
    const saved = pages.savePageDraft.mock.calls[0][1]
    expect(saved.blocks.map((b: { type: string }) => b.type)).toEqual(['text', 'faq'])
    expect(recordAudit).not.toHaveBeenCalled()
  })
  it('memilih bagian menyimpan draf dan mengingat pilihan; tambah memilih bagian baru', async () => {
    await expect(savePageAction(textForm({ op: 'pick:0' }))).rejects.toThrow('ok=draf&bagian=0')
    expect(recordAudit).not.toHaveBeenCalled()
    await expect(savePageAction(textForm({ op: 'add:faq' }))).rejects.toThrow('ok=draf&bagian=1')
    await expect(savePageAction(textForm({ bagian: '0' }))).rejects.toThrow('ok=draf&bagian=0')
    await expect(savePageAction(textForm({ bagian: 'x' }))).rejects.toThrow(/ok=draf$/)
  })
  it('foto baru di blok Foto diunggah dan id-nya masuk ke blok; ditolak → galat foto, bagian lain tersimpan', async () => {
    const f = textForm({ count: '2', b1_type: 'photo', b1_id: 'p1', b1_alt: 'Jemaat' })
    f.set('b1_file', new File(['x'], 'foto.png'))
    uploadImage.mockResolvedValueOnce({
      ok: true,
      id: '11111111-1111-4111-8111-111111111111',
      width: 800,
      height: 600,
    })
    await expect(savePageAction(f)).rejects.toThrow('ok=draf')
    expect(uploadImage).toHaveBeenCalledWith(expect.any(File), 'photo', 'u1')
    const saved = pages.savePageDraft.mock.calls.at(-1)![1]
    expect(saved.blocks[1]).toMatchObject({
      type: 'photo',
      props: { mediaId: '11111111-1111-4111-8111-111111111111', width: 800, height: 600 },
    })
    const g = textForm({ count: '2', b1_type: 'photo', b1_id: 'p1' })
    g.set('b1_file', new File(['x'], 'foto.png'))
    uploadImage.mockResolvedValueOnce({ ok: false, error: 'ukuran' })
    await expect(savePageAction(g)).rejects.toThrow('galat=foto-ukuran')
    expect(pages.savePageDraft).toHaveBeenCalledTimes(2)
    const none = textForm({ count: '1' })
    none.set('b0_file', new File(['x'], 'bukan-foto.png')) // blok teks: berkas diabaikan
    await expect(savePageAction(none)).rejects.toThrow('ok=draf')
    expect(uploadImage).toHaveBeenCalledTimes(2)
  })
  it('foto di blok Orang diunggah sebagai photoMediaId', async () => {
    const f = textForm({ count: '2', b1_type: 'person', b1_name: 'Pdt. A' })
    f.set('b1_file', new File(['x'], 'foto.png'))
    uploadImage.mockResolvedValueOnce({
      ok: true,
      id: '11111111-1111-4111-8111-111111111111',
      width: 400,
      height: 500,
    })
    await expect(savePageAction(f)).rejects.toThrow('ok=draf')
    const saved = pages.savePageDraft.mock.calls.at(-1)![1]
    expect(saved.blocks[1]).toMatchObject({
      type: 'person',
      props: { photoMediaId: '11111111-1111-4111-8111-111111111111', photoWidth: 400 },
    })
  })
  it('operasi blok tetap jalan walau judul kosong (judul lama dipakai)', async () => {
    await expect(savePageAction(textForm({ title: '', op: 'delete:0' }))).rejects.toThrow('ok=draf')
    expect(pages.savePageDraft).toHaveBeenCalledWith(
      ID,
      expect.objectContaining({ title: 'Natal', blocks: [] }),
    )
  })
  it('judul kosong tanpa operasi → galat isian', async () => {
    await expect(savePageAction(textForm({ title: '' }))).rejects.toThrow('galat=isian')
    expect(pages.savePageDraft).not.toHaveBeenCalled()
  })
  it('terbit: perlu page.publish, validasi ketat, buang cache halaman+menu+beranda', async () => {
    await expect(savePageAction(textForm({ intent: 'publish' }))).rejects.toThrow('ok=terbit')
    expect(authorize).toHaveBeenCalledWith('page.publish', 'b1')
    expect(pages.publishPage).toHaveBeenCalledWith(ID, expect.any(Array))
    for (const t of ['page:natal', 'menu', 'home']) expect(updateTag).toHaveBeenCalledWith(t)
    expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'page.published' }))
  })
  it('terbit dengan bagian belum lengkap: draf tersimpan, tidak terbit', async () => {
    const f = textForm({
      intent: 'publish',
      count: '2',
      b1_type: 'whatsapp',
      b1_label: 'Tanya',
      b1_wa: '',
    })
    await expect(savePageAction(f)).rejects.toThrow('galat=lengkap')
    expect(pages.savePageDraft).toHaveBeenCalled()
    expect(pages.publishPage).not.toHaveBeenCalled()
  })
  it('batal terbit dan hapus', async () => {
    await expect(savePageAction(form({ id: ID, intent: 'unpublish' }))).rejects.toThrow(
      'ok=dibatalkan',
    )
    expect(pages.unpublishPage).toHaveBeenCalledWith(ID)
    expect(updateTag).toHaveBeenCalledWith('page:natal')
    pages.getPage.mockResolvedValue(page({ published: [], publishedAt: 'x' }))
    updateTag.mockClear()
    await expect(savePageAction(form({ id: ID, intent: 'delete' }))).rejects.toThrow(
      'REDIRECT:/admin/halaman?ok=dihapus',
    )
    expect(pages.deletePage).toHaveBeenCalledWith(ID)
    expect(updateTag).toHaveBeenCalledWith('menu')
    // menghapus draf yang belum pernah terbit tidak membuang cache
    pages.getPage.mockResolvedValue(page())
    updateTag.mockClear()
    await expect(savePageAction(form({ id: ID, intent: 'delete', title: '' }))).rejects.toThrow(
      'ok=dihapus',
    )
    expect(updateTag).not.toHaveBeenCalled()
  })
  it('galat: sesi, id, halaman tak ada, izin', async () => {
    getSession.mockResolvedValue(null)
    await expect(savePageAction(textForm())).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    await expect(savePageAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
    pages.getPage.mockResolvedValue(null)
    await expect(savePageAction(textForm())).rejects.toThrow('galat=isian')
    pages.getPage.mockResolvedValue(page())
    authorize.mockRejectedValue(new ForbiddenError('page.publish'))
    await expect(savePageAction(textForm({ intent: 'publish' }))).rejects.toThrow('galat=izin')
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(savePageAction(textForm())).rejects.toThrow('DB mati')
    expect(pages.savePageDraft).not.toHaveBeenCalled()
  })
  it('intent asing diperlakukan sebagai simpan draf (bukan hapus)', async () => {
    await expect(savePageAction(textForm({ intent: 'hapus-semua' }))).rejects.toThrow('ok=draf')
    expect(pages.deletePage).not.toHaveBeenCalled()
  })
})

describe('/admin/halaman/baru', () => {
  it('formulir dalam kerangka admin; opsi seluruh gereja hanya Admin; tanpa izin', async () => {
    const html = await baruRender({ galat: 'alamat' })
    expect(html).toContain('Halaman baru')
    expect(html).toContain('Tentang Kami')
    expect(html).toContain('value="church"')
    expect(html).toContain('sudah dipakai')
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await baruRender()).not.toContain('value="church"')
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await baruRender()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(baruRender()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})
