import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const updateTag = vi.fn()
const data = {
  listSermons: vi.fn(),
  getSermon: vi.fn(),
  createSermon: vi.fn(),
  updateSermon: vi.fn(),
  deleteSermon: vi.fn(),
}
vi.mock('next/cache', () => ({ updateTag: (...a: unknown[]) => updateTag(...a) }))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/sermons', () => ({
  listSermons: (...a: unknown[]) => data.listSermons(...a),
  getSermon: (...a: unknown[]) => data.getSermon(...a),
  createSermon: (...a: unknown[]) => data.createSermon(...a),
  updateSermon: (...a: unknown[]) => data.updateSermon(...a),
  deleteSermon: (...a: unknown[]) => data.deleteSermon(...a),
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
import SuntingKhotbah from './[id]/page'
import { deleteSermonAction, saveSermonAction } from './actions'
import KelolaKhotbah from './page'
import BaruKhotbah from './baru/page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const valid = (o: Record<string, string> = {}) =>
  form({
    title: 'Judul',
    preachedOn: '2026-12-13',
    preacher: '',
    verseRef: '',
    videoUrl: '',
    summary: '',
    status: 'terbit',
    ...o,
  })
const sermon = (o = {}) => ({
  id: ID,
  branchId: 'b1',
  title: 'Judul',
  preachedOn: '2026-12-13',
  preacher: 'Pdt. A',
  verseRef: '',
  videoUrl: '',
  summary: '',
  status: 'terbit',
  ...o,
})
const list = async (q = {}) =>
  renderToStaticMarkup(await KelolaKhotbah({ searchParams: Promise.resolve(q) }))
const fresh = async (q = {}) =>
  renderToStaticMarkup(await BaruKhotbah({ searchParams: Promise.resolve(q) }))
const edit = async (id = ID, q = {}) =>
  renderToStaticMarkup(
    await SuntingKhotbah({ params: Promise.resolve({ id }), searchParams: Promise.resolve(q) }),
  )

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    updateTag,
    ...Object.values(data),
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
  authorize.mockResolvedValue({})
  data.listSermons.mockResolvedValue([])
})

describe('saveSermonAction', () => {
  it('baru: cabang kerja → simpan → buang cache → audit tanpa isi', async () => {
    data.createSermon.mockResolvedValue(ID)
    await expect(saveSermonAction(valid())).rejects.toThrow('REDIRECT:/admin/khotbah?ok=dibuat')
    expect(authorize).toHaveBeenCalledWith('announcement.write', 'b1')
    expect(data.createSermon).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ title: 'Judul' }),
    )
    expect(updateTag).toHaveBeenCalledWith('sermons')
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'sermon.created',
      targetType: 'sermon',
      targetId: ID,
      branchId: 'b1',
      details: { status: 'terbit' },
    })
  })
  it('ubah: khotbah cabang lain / tak ada / gagal simpan ditolak', async () => {
    data.getSermon.mockResolvedValue(sermon())
    data.updateSermon.mockResolvedValue(true)
    await expect(saveSermonAction(valid({ id: ID }))).rejects.toThrow('ok=diubah')
    expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'sermon.updated' }))
    data.getSermon.mockResolvedValue(sermon({ branchId: 'b2' }))
    await expect(saveSermonAction(valid({ id: ID }))).rejects.toThrow('galat=isian')
    data.getSermon.mockResolvedValue(null)
    await expect(saveSermonAction(valid({ id: ID }))).rejects.toThrow('galat=isian')
    data.getSermon.mockResolvedValue(sermon())
    data.updateSermon.mockResolvedValue(false)
    await expect(saveSermonAction(valid({ id: ID }))).rejects.toThrow('galat=isian')
  })
  it('isian/id tak sah, tautan bukan https, tanpa sesi/cabang/izin, galat lain', async () => {
    await expect(saveSermonAction(valid({ title: '' }))).rejects.toThrow(
      '/admin/khotbah/baru?galat=isian',
    )
    await expect(saveSermonAction(valid({ videoUrl: 'http://x.id' }))).rejects.toThrow(
      'galat=isian',
    )
    await expect(saveSermonAction(valid({ id: 'x' }))).rejects.toThrow('galat=isian')
    expect(data.createSermon).not.toHaveBeenCalled()
    getGrants.mockResolvedValue([])
    await expect(saveSermonAction(valid())).rejects.toThrow('galat=izin')
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    authorize.mockRejectedValue(new ForbiddenError('announcement.write'))
    await expect(saveSermonAction(valid())).rejects.toThrow('galat=izin')
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(saveSermonAction(valid())).rejects.toThrow('DB mati')
    getSession.mockResolvedValue(null)
    await expect(saveSermonAction(valid())).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('deleteSermonAction', () => {
  it('hapus → buang cache → audit; asing/tak ada/tanpa izin ditolak', async () => {
    data.getSermon.mockResolvedValue(sermon())
    await expect(deleteSermonAction(form({ id: ID }))).rejects.toThrow('ok=dihapus')
    expect(updateTag).toHaveBeenCalledWith('sermons')
    expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'sermon.deleted' }))
    data.getSermon.mockResolvedValue(sermon({ branchId: 'b2' }))
    await expect(deleteSermonAction(form({ id: ID }))).rejects.toThrow('galat=isian')
    await expect(deleteSermonAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
    data.getSermon.mockResolvedValue(sermon())
    authorize.mockRejectedValue(new ForbiddenError('announcement.write'))
    await expect(deleteSermonAction(form({ id: ID }))).rejects.toThrow('galat=izin')
    getSession.mockResolvedValue(null)
    await expect(deleteSermonAction(form({ id: ID }))).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('halaman admin khotbah', () => {
  it('daftar: status, pengkhotbah, formulir baru, pesan; kosong', async () => {
    data.listSermons.mockResolvedValue([
      sermon({ id: 'a', title: 'Draf Satu', status: 'draf' }),
      sermon({ id: 'b', title: 'Terbit Dua' }),
    ])
    const html = await list({ ok: 'dibuat', galat: 'izin' })
    expect(html).toContain('Draf Satu')
    expect(html).toContain('Pdt. A')
    expect(html).toContain('href="/admin/khotbah/a"')
    expect(html).toContain('Khotbah disimpan.')
    expect(html).toContain('belum diizinkan')
    expect(html).toContain('href="/admin/khotbah/baru"')
    expect(html).not.toContain('name="videoUrl"')
    data.listSermons.mockResolvedValue([])
    expect(await list()).toContain('Belum ada khotbah')
  })
  it('daftar: tanpa izin → pesan; tanpa sesi → masuk', async () => {
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await list()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(list()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('sunting: formulir terisi + hapus; 404; tanpa izin', async () => {
    data.getSermon.mockResolvedValue(sermon({ title: 'Terisi' }))
    const html = await edit(ID, { galat: 'isian' })
    expect(html).toContain('value="Terisi"')
    expect(html).toContain('Hapus khotbah')
    expect(html).toContain('Isian belum tepat')
    await expect(edit('x')).rejects.toThrow('NOT_FOUND')
    data.getSermon.mockResolvedValue(sermon({ branchId: 'b2' }))
    await expect(edit()).rejects.toThrow('NOT_FOUND')
    data.getSermon.mockResolvedValue(sermon())
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await edit()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(edit()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('halaman /baru khotbah', () => {
  it('formulir kosong dalam kerangka admin, pesan galat, tanpa izin, tanpa sesi', async () => {
    const html = await fresh({ galat: 'izin' })
    expect(html).toContain('Khotbah baru')
    expect(html).toContain('name="videoUrl"')
    expect(html).toContain('href="/admin/khotbah"')
    expect(html).toContain('belum diizinkan')
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await fresh()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(fresh()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})
