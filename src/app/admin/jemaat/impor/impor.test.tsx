import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const importMembers = vi.fn()
const listAllMembers = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/members-import', () => ({
  importMembers: (...a: unknown[]) => importMembers(...a),
}))
vi.mock('@/lib/data/members', () => ({ listAllMembers: (...a: unknown[]) => listAllMembers(...a) }))
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { ForbiddenError } from '@/lib/auth/authorize'
import { GET } from '../ekspor/route'
import { importMembersAction } from './actions'
import { ImportForm } from './ImportForm'
import ImporJemaat from './page'

const fd = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const idle = { status: 'idle' } as const
const report = { total: 2, created: 1, duplicates: [{ line: 3 }], errors: [] }

beforeEach(() => {
  for (const m of [getSession, getGrants, authorize, recordAudit, importMembers, listAllMembers])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  authorize.mockResolvedValue({})
  importMembers.mockResolvedValue(report)
  listAllMembers.mockResolvedValue([])
})

describe('importMembersAction', () => {
  const csv = 'nama_lengkap\nBudi'
  it('periksa dulu: dry run, tanpa audit', async () => {
    const r = await importMembersAction(idle, fd({ csv, intent: 'check' }))
    expect(r).toEqual({ status: 'done', imported: false, report })
    expect(importMembers).toHaveBeenCalledWith('b1', expect.any(Array), true)
    expect(authorize).toHaveBeenCalledWith('member.write', 'b1')
    expect(recordAudit).not.toHaveBeenCalled()
  })
  it('impor: menyimpan dan mencatat audit hanya berupa hitungan', async () => {
    const r = await importMembersAction(idle, fd({ csv, intent: 'import' }))
    expect(r).toMatchObject({ status: 'done', imported: true })
    expect(importMembers).toHaveBeenCalledWith('b1', expect.any(Array), false)
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'member.imported',
      targetType: 'member',
      targetId: null,
      branchId: 'b1',
      details: { created: 1, duplicates: 1, errors: 0 },
    })
    expect(JSON.stringify(recordAudit.mock.calls)).not.toContain('Budi')
  })
  it('intent asing dianggap periksa (tidak pernah menyimpan tak sengaja)', async () => {
    await importMembersAction(idle, fd({ csv, intent: 'hapus-semua' }))
    expect(importMembers).toHaveBeenCalledWith('b1', expect.any(Array), true)
  })
  it('CSV bermasalah → galat tanpa menyentuh data; isian bukan teks diabaikan', async () => {
    expect(await importMembersAction(idle, fd({ csv: 'nik\n1' }))).toMatchObject({
      status: 'error',
      message: expect.stringContaining('nama_lengkap'),
    })
    const f = new FormData()
    f.set('csv', new File(['x'], 'x.csv'))
    expect(await importMembersAction(idle, f)).toMatchObject({ status: 'error' })
    expect(importMembers).not.toHaveBeenCalled()
  })
  it('tanpa izin / cabang → galat; tanpa sesi → masuk; galat tak terduga dilempar', async () => {
    authorize.mockRejectedValue(new ForbiddenError('member.write'))
    expect(await importMembersAction(idle, fd({ csv }))).toMatchObject({
      status: 'error',
      message: expect.stringContaining('belum diizinkan'),
    })
    getGrants.mockResolvedValue([])
    expect((await importMembersAction(idle, fd({ csv }))).status).toBe('error')
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(importMembersAction(idle, fd({ csv }))).rejects.toThrow('DB mati')
    getSession.mockResolvedValue(null)
    await expect(importMembersAction(idle, fd({ csv }))).rejects.toThrow('REDIRECT:/admin/masuk')
    expect(importMembers).not.toHaveBeenCalled()
  })
})

describe('halaman impor & form', () => {
  it('petunjuk dan form; larangan NIK; tanpa izin → pesan', async () => {
    const html = renderToStaticMarkup(await ImporJemaat())
    expect(html).toContain('Impor jemaat dari CSV')
    expect(html).toContain('Periksa dulu')
    expect(html).toContain('type="file"')
    expect(html).toContain('nama_lengkap')
    expect(html).toContain('Jangan sertakan NIK')
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(renderToStaticMarkup(await ImporJemaat())).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(ImporJemaat()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('keadaan awal form tanpa pesan', () => {
    const html = renderToStaticMarkup(<ImportForm template="a,b" />)
    expect(html).toContain('placeholder="a,b"')
    expect(html).not.toContain('role="status"')
  })
})

describe('GET /admin/jemaat/ekspor', () => {
  it('Admin Gereja: CSV unduhan tanpa cache, tercatat di audit (hitungan saja)', async () => {
    listAllMembers.mockResolvedValue([
      {
        id: 'i',
        fullName: 'Budi',
        nickname: '',
        sex: null,
        birthDay: null,
        birthMonth: null,
        birthYear: null,
        wa: '',
        lifeStatus: 'hidup',
        baptizedOn: null,
        sidiOn: null,
        marriedOn: null,
        branchStatus: 'tetap',
        household: null,
      },
    ])
    const res = await GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('text/csv')
    expect(res.headers.get('Content-Disposition')).toContain('attachment')
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(await res.text()).toContain('Budi')
    expect(authorize).toHaveBeenCalledWith('member.export', 'b1')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'member.exported', details: { count: 1 } }),
    )
  })
  it('tanpa sesi 401; tanpa izin 403; tanpa cabang 403; galat lain dilempar', async () => {
    getSession.mockResolvedValue(null)
    expect((await GET()).status).toBe(401)
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    authorize.mockRejectedValue(new ForbiddenError('member.export'))
    const denied = await GET()
    expect(denied.status).toBe(403)
    expect(denied.headers.get('Cache-Control')).toBe('no-store')
    getGrants.mockResolvedValue([])
    expect((await GET()).status).toBe(403)
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(GET()).rejects.toThrow('DB mati')
    expect(listAllMembers).not.toHaveBeenCalled()
  })
})
