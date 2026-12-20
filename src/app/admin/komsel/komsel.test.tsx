import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  Forbidden: class Forbidden extends Error {},
  getSession: vi.fn(),
  getGrants: vi.fn(),
  managedBranchId: vi.fn(),
  authorize: vi.fn(),
  createKomsel: vi.fn(),
  updateKomsel: vi.fn(),
  deleteKomsel: vi.fn(),
  getKomsel: vi.fn(),
  listKomselForBranch: vi.fn(),
  recordAudit: vi.fn(),
  updateTag: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => h.getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: (...a: unknown[]) => h.getGrants(...a) }))
vi.mock('@/lib/auth/branch', () => ({
  managedBranchId: (...a: unknown[]) => h.managedBranchId(...a),
}))
vi.mock('@/lib/auth/authorize', () => ({
  authorize: (...a: unknown[]) => h.authorize(...a),
  ForbiddenError: h.Forbidden,
}))
vi.mock('@/lib/data/komsel', () => ({
  createKomsel: (...a: unknown[]) => h.createKomsel(...a),
  updateKomsel: (...a: unknown[]) => h.updateKomsel(...a),
  deleteKomsel: (...a: unknown[]) => h.deleteKomsel(...a),
  getKomsel: (...a: unknown[]) => h.getKomsel(...a),
  listKomselForBranch: (...a: unknown[]) => h.listKomselForBranch(...a),
}))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => h.recordAudit(e) }))
vi.mock('next/cache', () => ({ updateTag: (t: string) => h.updateTag(t) }))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

import KelolaKomsel from './page'
import KomselBaru from './baru/page'
import SuntingKomsel from './[id]/page'
import { deleteKomselAction, saveKomselAction } from './actions'

const ID = '00000000-0000-4000-8000-0000000000c1'
const OK = {
  name: 'Komsel A',
  dayOfWeek: '5',
  startTime: '19:00',
  area: 'Kelurahan X',
  description: '',
  leaderNickname: 'Kak Dimas',
  status: 'aktif',
}
const form = (o: Record<string, string> = OK) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const item = {
  id: ID,
  branchId: 'b1',
  branchName: 'Pusat',
  name: 'Komsel A',
  dayOfWeek: 5,
  startTime: '19:00',
  area: 'Kelurahan X',
  description: '',
  leaderNickname: '',
  status: 'aktif',
}
const secretary = [{ role: 'secretary', branchId: 'b1' }]

beforeEach(() => {
  for (const [k, m] of Object.entries(h))
    if (k !== 'Forbidden') (m as ReturnType<typeof vi.fn>).mockReset()
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.getGrants.mockResolvedValue(secretary)
  h.managedBranchId.mockResolvedValue('b1')
  h.createKomsel.mockResolvedValue(ID)
  h.updateKomsel.mockResolvedValue(true)
  h.getKomsel.mockResolvedValue(item)
  h.listKomselForBranch.mockResolvedValue([item])
})

describe('saveKomselAction', () => {
  it('tanpa sesi → masuk; tanpa cabang/izin → galat izin; galat lain dilempar', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(saveKomselAction(form())).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.managedBranchId.mockResolvedValue(null)
    await expect(saveKomselAction(form())).rejects.toThrow('galat=izin')
    h.managedBranchId.mockResolvedValue('b1')
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(saveKomselAction(form())).rejects.toThrow('galat=izin')
    h.authorize.mockRejectedValue(new Error('db'))
    await expect(saveKomselAction(form())).rejects.toThrow('db')
    expect(h.createKomsel).not.toHaveBeenCalled()
  })
  it('isian atau id tidak valid ditolak', async () => {
    await expect(saveKomselAction(form({ ...OK, area: '' }))).rejects.toThrow('galat=isian')
    await expect(saveKomselAction(form({ ...OK, id: 'bukan-uuid' }))).rejects.toThrow('galat=isian')
    expect(h.createKomsel).not.toHaveBeenCalled()
  })
  it('membuat: izin per cabang, cache dibatalkan, audit tanpa nama/wilayah', async () => {
    await expect(saveKomselAction(form())).rejects.toThrow('ok=dibuat')
    expect(h.authorize).toHaveBeenCalledWith('komsel.manage', 'b1')
    expect(h.createKomsel).toHaveBeenCalledWith('b1', expect.objectContaining({ name: 'Komsel A' }))
    expect(h.updateTag).toHaveBeenCalledWith('komsel')
    const e = h.recordAudit.mock.calls[0]![0]
    expect(e).toMatchObject({
      action: 'komsel.created',
      branchId: 'b1',
      details: { status: 'aktif' },
    })
    expect(JSON.stringify(e)).not.toContain('Kelurahan')
  })
  it('mengubah komsel cabang sendiri; komsel cabang lain atau hilang ditolak', async () => {
    await expect(saveKomselAction(form({ ...OK, id: ID }))).rejects.toThrow('ok=diubah')
    expect(h.updateKomsel).toHaveBeenCalledWith(
      ID,
      expect.objectContaining({ area: 'Kelurahan X' }),
    )
    h.getKomsel.mockResolvedValue({ ...item, branchId: 'b2' })
    await expect(saveKomselAction(form({ ...OK, id: ID }))).rejects.toThrow('galat=isian')
    h.getKomsel.mockResolvedValue(null)
    await expect(saveKomselAction(form({ ...OK, id: ID }))).rejects.toThrow('galat=isian')
    h.getKomsel.mockResolvedValue(item)
    h.updateKomsel.mockResolvedValue(false)
    await expect(saveKomselAction(form({ ...OK, id: ID }))).rejects.toThrow('galat=isian')
  })
})

describe('deleteKomselAction', () => {
  it('tanpa sesi → masuk; id tidak valid / cabang lain ditolak', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(deleteKomselAction(form({ id: ID }))).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    await expect(deleteKomselAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
    h.getKomsel.mockResolvedValue({ ...item, branchId: 'b2' })
    await expect(deleteKomselAction(form({ id: ID }))).rejects.toThrow('galat=isian')
    expect(h.deleteKomsel).not.toHaveBeenCalled()
  })
  it('menghapus, membatalkan cache, dan mencatat audit', async () => {
    await expect(deleteKomselAction(form({ id: ID }))).rejects.toThrow('ok=dihapus')
    expect(h.deleteKomsel).toHaveBeenCalledWith(ID)
    expect(h.updateTag).toHaveBeenCalledWith('komsel')
    expect(h.recordAudit.mock.calls[0]![0]).toMatchObject({
      action: 'komsel.deleted',
      targetId: ID,
    })
  })
})

describe('halaman kelola komsel', () => {
  const page = async (sp = {}) =>
    renderToStaticMarkup(await KelolaKomsel({ searchParams: Promise.resolve(sp) }))
  it('tanpa sesi → masuk', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(KelolaKomsel({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      'REDIRECT:/admin/masuk',
    )
  })
  it('peran tanpa izin atau tanpa cabang ditolak', async () => {
    h.getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await page()).toContain('belum diizinkan')
    h.managedBranchId.mockResolvedValue(null)
    expect(await page()).toContain('belum diizinkan')
  })
  it('menampilkan daftar, form tambah, pesan sukses dan galat', async () => {
    const html = await page({ ok: 'dibuat' })
    expect(html).toContain('Komsel A')
    expect(html).toContain('href="/admin/komsel/baru"')
    expect(html).toContain(`href="/admin/komsel/${ID}"`)
    expect(html).toContain('Komsel disimpan')
    expect(html).not.toContain('name="address"')
    expect(await page({ galat: 'izin' })).toContain('belum diizinkan mengelola')
    expect(await page({ galat: 'aneh' })).toContain('Isian belum tepat')
  })
  it('daftar kosong', async () => {
    h.listKomselForBranch.mockResolvedValue([])
    expect(await page()).toContain('Belum ada komsel')
  })
})

describe('/admin/komsel/baru dan /[id]', () => {
  const fresh = async (q = {}) =>
    renderToStaticMarkup(await KomselBaru({ searchParams: Promise.resolve(q) }))
  const edit = async (id = ID, q = {}) =>
    renderToStaticMarkup(
      await SuntingKomsel({ params: Promise.resolve({ id }), searchParams: Promise.resolve(q) }),
    )
  it('baru: formulir kosong, galat, tanpa izin, tanpa sesi', async () => {
    const html = await fresh({ galat: 'isian' })
    expect(html).toContain('Komsel baru')
    expect(html).toContain('name="name"')
    expect(html).toContain('Isian belum tepat')
    h.getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await fresh()).toContain('belum diizinkan')
    h.getSession.mockResolvedValue(null)
    await expect(fresh()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('sunting: formulir terisi + hapus; 404; tanpa izin; kesalahan simpan kembali ke halaman ini', async () => {
    const html = await edit(ID, { galat: 'isian' })
    expect(html).toContain('Komsel A')
    expect(html).toContain('Hapus komsel')
    await expect(edit('x')).rejects.toThrow('NOT_FOUND')
    h.getKomsel.mockResolvedValue({ ...item, branchId: 'b2' })
    await expect(edit()).rejects.toThrow('NOT_FOUND')
    h.getKomsel.mockResolvedValue(item)
    h.getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await edit()).toContain('belum diizinkan')
    h.getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    h.getSession.mockResolvedValue(null)
    await expect(edit()).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    await expect(saveKomselAction(form({ ...OK, id: ID, area: '' }))).rejects.toThrow(
      `/admin/komsel/${ID}?galat=isian`,
    )
    await expect(saveKomselAction(form({ ...OK, area: '' }))).rejects.toThrow(
      '/admin/komsel/baru?galat=isian',
    )
  })
})
