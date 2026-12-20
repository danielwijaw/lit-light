import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  Forbidden: class Forbidden extends Error {},
  getSession: vi.fn(),
  getGrants: vi.fn(),
  authorize: vi.fn(),
  createBranch: vi.fn(),
  updateBranch: vi.fn(),
  listBranchDetails: vi.fn(),
  recordAudit: vi.fn(),
  updateTag: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => h.getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: (...a: unknown[]) => h.getGrants(...a) }))
vi.mock('@/lib/auth/authorize', () => ({
  authorize: (...a: unknown[]) => h.authorize(...a),
  ForbiddenError: h.Forbidden,
}))
vi.mock('@/lib/data/branches', () => ({
  createBranch: (...a: unknown[]) => h.createBranch(...a),
  updateBranch: (...a: unknown[]) => h.updateBranch(...a),
  listBranchDetails: () => h.listBranchDetails(),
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

import CabangPage from './page'
import CabangBaru from './baru/page'
import SuntingCabang from './[id]/page'
import { createBranchAction, updateBranchAction } from './actions'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const OK = { name: 'Cabang Timur', address: 'Jl. Timur 5', mapsUrl: '' }

beforeEach(() => {
  for (const [k, m] of Object.entries(h))
    if (k !== 'Forbidden') (m as ReturnType<typeof vi.fn>).mockReset()
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  h.createBranch.mockResolvedValue(ID)
  h.updateBranch.mockResolvedValue(true)
  h.listBranchDetails.mockResolvedValue([
    { id: ID, name: 'Pusat', address: 'Jl. Pusat 1', mapsUrl: '' },
    { id: '2', name: 'Timur', address: '', mapsUrl: 'https://maps.app.goo.gl/x' },
  ])
})

describe('aksi cabang', () => {
  it('tanpa sesi → masuk; tanpa izin → galat izin; galat lain dilempar', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(createBranchAction(form(OK))).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(createBranchAction(form(OK))).rejects.toThrow('galat=izin')
    h.authorize.mockRejectedValue(new Error('db'))
    await expect(updateBranchAction(form({ id: ID, ...OK }))).rejects.toThrow('db')
  })
  it('tambah: izin seluruh gereja, simpan, buang cache, audit tanpa isian', async () => {
    await expect(createBranchAction(form(OK))).rejects.toThrow('ok=dibuat')
    expect(h.authorize).toHaveBeenCalledWith('user.manage', null)
    expect(h.createBranch).toHaveBeenCalledWith(OK)
    for (const t of ['church', 'home']) expect(h.updateTag).toHaveBeenCalledWith(t)
    expect(h.recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'branch.created',
      targetType: 'branch',
      targetId: ID,
    })
  })
  it('isian tak sah (nama kosong, tautan bukan https) → galat isian, tidak menyimpan', async () => {
    await expect(createBranchAction(form({ ...OK, name: '' }))).rejects.toThrow('galat=isian')
    await expect(
      createBranchAction(form({ ...OK, mapsUrl: 'http://maps.example/x' })),
    ).rejects.toThrow('galat=isian')
    expect(h.createBranch).not.toHaveBeenCalled()
  })
  it('ubah: id harus uuid dan cabang harus ada', async () => {
    await expect(updateBranchAction(form({ id: ID, ...OK }))).rejects.toThrow('ok=1')
    expect(h.updateBranch).toHaveBeenCalledWith(ID, OK)
    expect(h.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'branch.updated' }),
    )
    await expect(updateBranchAction(form({ id: 'x', ...OK }))).rejects.toThrow('galat=isian')
    h.updateBranch.mockResolvedValue(false)
    await expect(updateBranchAction(form({ id: ID, ...OK }))).rejects.toThrow('galat=isian')
  })
})

describe('halaman /admin/cabang', () => {
  const render = async (q = {}) =>
    renderToStaticMarkup(await CabangPage({ searchParams: Promise.resolve(q) }))
  it('Admin Gereja: daftar cabang (utama + lain) dan formulir tambah', async () => {
    const html = await render({ ok: '1' })
    expect(html).toContain('Cabang utama')
    expect(html).toContain('Pusat')
    expect(html).toContain('href="/admin/cabang/baru"')
    expect(html).toContain('Tersimpan')
  })
  it('pesan galat; tanpa sesi → masuk; bukan Admin Gereja → ditolak', async () => {
    expect(await render({ galat: 'izin' })).toContain('tidak punya izin')
    expect(await render({ galat: 'isian' })).toContain('https://')
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await render()).toContain('hanya untuk Admin Gereja')
    h.getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('halaman /admin/cabang/baru dan /[id]', () => {
  const fresh = async (q = {}) =>
    renderToStaticMarkup(await CabangBaru({ searchParams: Promise.resolve(q) }))
  const edit = async (id: string) =>
    renderToStaticMarkup(
      await SuntingCabang({
        params: Promise.resolve({ id }),
        searchParams: Promise.resolve({ galat: 'isian' }),
      }),
    )
  it('baru: formulir; ditolak bukan Admin; tanpa sesi', async () => {
    expect(await fresh()).toContain('name="mapsUrl"')
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await fresh()).toContain('hanya untuk Admin Gereja')
    h.getSession.mockResolvedValue(null)
    await expect(fresh()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('sunting: terisi; 404; ditolak; galat simpan kembali ke halaman ini', async () => {
    const list = await h.listBranchDetails()
    const html = await edit(list[0].id)
    expect(html).toContain('value="Pusat"')
    expect(html).toContain('Isian belum valid')
    await expect(edit('tidak-ada')).rejects.toThrow('NOT_FOUND')
    await expect(updateBranchAction(form({ id: ID, ...OK, name: '' }))).rejects.toThrow(
      `/admin/cabang/${ID}?galat=isian`,
    )
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await edit('x')).toContain('hanya untuk Admin Gereja')
    h.getSession.mockResolvedValue(null)
    await expect(edit('x')).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})
