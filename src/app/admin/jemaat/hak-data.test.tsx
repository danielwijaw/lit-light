import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const erasure = { anonymizeSubject: vi.fn(), eraseSubject: vi.fn() }
const getMember = vi.fn()
const getFamily = vi.fn()
const listConsents = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/erasure', () => ({
  anonymizeSubject: (...a: unknown[]) => erasure.anonymizeSubject(...a),
  eraseSubject: (...a: unknown[]) => erasure.eraseSubject(...a),
}))
vi.mock('@/lib/data/members', () => ({ getMember: (...a: unknown[]) => getMember(...a) }))
vi.mock('@/lib/data/family', () => ({
  getFamily: (...a: unknown[]) => getFamily(...a),
  listConsents: (...a: unknown[]) => listConsents(...a),
}))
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
import { GET } from './[id]/data/route'
import { DataRights } from './DataRights'
import { anonymizeMemberAction, eraseMemberAction } from './erasure-actions'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const member = {
  id: ID,
  fullName: 'Budi',
  nickname: '',
  sex: null,
  birthDay: null,
  birthMonth: null,
  birthYear: 1990,
  wa: '',
  lifeStatus: 'hidup',
  baptizedOn: null,
  sidiOn: null,
  marriedOn: null,
  branchStatus: 'tetap',
  household: null,
  anonymizedAt: null,
  archive: null,
}

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    getMember,
    getFamily,
    listConsents,
    ...Object.values(erasure),
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  authorize.mockResolvedValue({})
})

describe('anonymizeMemberAction', () => {
  const ok = (o: Record<string, string> = {}) => form({ memberId: ID, mengerti: 'ya', ...o })
  it('authz member.erase → anonimkan → audit hanya id', async () => {
    erasure.anonymizeSubject.mockResolvedValue('ok')
    await expect(anonymizeMemberAction(ok())).rejects.toThrow(
      `REDIRECT:/admin/jemaat/${ID}?ok=anonim`,
    )
    expect(authorize).toHaveBeenCalledWith('member.erase', 'b1')
    expect(erasure.anonymizeSubject).toHaveBeenCalledWith('b1', ID)
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'member.anonymized',
      targetType: 'member',
      targetId: ID,
      branchId: 'b1',
    })
  })
  it('tanpa centang konfirmasi tidak menyentuh data; hasil lain dipetakan ke galat', async () => {
    await expect(anonymizeMemberAction(form({ memberId: ID }))).rejects.toThrow('galat=konfirmasi')
    expect(erasure.anonymizeSubject).not.toHaveBeenCalled()
    for (const [r, galat] of [
      ['already', 'anonim'],
      ['multi_cabang', 'cabang'],
      ['not_found', 'isian'],
    ] as const) {
      erasure.anonymizeSubject.mockResolvedValue(r)
      await expect(anonymizeMemberAction(ok())).rejects.toThrow(`galat=${galat}`)
    }
    expect(recordAudit).not.toHaveBeenCalled()
  })
  it('id salah, tanpa sesi, tanpa izin', async () => {
    await expect(anonymizeMemberAction(form({ memberId: 'x' }))).rejects.toThrow(
      'REDIRECT:/admin/jemaat?galat=isian',
    )
    authorize.mockRejectedValue(new ForbiddenError('member.erase'))
    await expect(anonymizeMemberAction(ok())).rejects.toThrow('galat=izin')
    getSession.mockResolvedValue(null)
    await expect(anonymizeMemberAction(ok())).rejects.toThrow('REDIRECT:/admin/masuk')
    expect(erasure.anonymizeSubject).not.toHaveBeenCalled()
  })
})

describe('eraseMemberAction', () => {
  const ok = (o: Record<string, string> = {}) => form({ memberId: ID, konfirmasi: 'HAPUS', ...o })
  it('hanya jika diketik persis HAPUS; sukses → daftar dengan pesan, audit', async () => {
    erasure.eraseSubject.mockResolvedValue('ok')
    for (const bad of ['', 'hapus', 'HAPUS ', 'ya'])
      await expect(eraseMemberAction(ok({ konfirmasi: bad }))).rejects.toThrow('galat=konfirmasi')
    expect(erasure.eraseSubject).not.toHaveBeenCalled()
    await expect(eraseMemberAction(ok())).rejects.toThrow('REDIRECT:/admin/jemaat?ok=dihapus')
    expect(erasure.eraseSubject).toHaveBeenCalledWith('b1', ID)
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'member.erased', targetId: ID }),
    )
  })
  it('gagal → kembali ke halaman jemaat dengan galat; tanpa izin ditolak', async () => {
    erasure.eraseSubject.mockResolvedValue('multi_cabang')
    await expect(eraseMemberAction(ok())).rejects.toThrow('galat=cabang')
    erasure.eraseSubject.mockResolvedValue('not_found')
    await expect(eraseMemberAction(ok())).rejects.toThrow('galat=isian')
    expect(recordAudit).not.toHaveBeenCalled()
    authorize.mockRejectedValue(new ForbiddenError('member.erase'))
    await expect(eraseMemberAction(ok())).rejects.toThrow('galat=izin')
    await expect(eraseMemberAction(form({ memberId: 'bad' }))).rejects.toThrow('?galat=isian')
  })
})

describe('GET /admin/jemaat/[id]/data', () => {
  const call = (id = ID) => GET(new Request('http://x'), { params: Promise.resolve({ id }) })
  it('unduh JSON tanpa cache; audit tanpa nama', async () => {
    getMember.mockResolvedValue(member)
    getFamily.mockResolvedValue({
      parents: [],
      children: [],
      spouses: [],
      siblings: [],
      grandparents: [],
      grandchildren: [],
    })
    listConsents.mockResolvedValue([])
    const res = await call()
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('application/json')
    expect(res.headers.get('Content-Disposition')).toContain('attachment')
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect((await res.json()).jemaat.nama_lengkap).toBe('Budi')
    expect(authorize).toHaveBeenCalledWith('member.export', 'b1')
    const audit = recordAudit.mock.calls[0][0]
    expect(audit).toMatchObject({ action: 'member.data_exported', targetId: ID })
    expect(JSON.stringify(audit)).not.toContain('Budi')
  })
  it('401 tanpa sesi, 403 tanpa izin/cabang, 404 untuk id tak sah atau tak ada, galat lain dilempar', async () => {
    getSession.mockResolvedValue(null)
    expect((await call()).status).toBe(401)
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    authorize.mockRejectedValue(new ForbiddenError('member.export'))
    expect((await call()).status).toBe(403)
    getGrants.mockResolvedValue([])
    expect((await call()).status).toBe(403)
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    authorize.mockResolvedValue({})
    expect((await call('bukan-uuid')).status).toBe(404)
    getMember.mockResolvedValue(null)
    expect((await call()).status).toBe(404)
    expect(recordAudit).not.toHaveBeenCalled()
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(call()).rejects.toThrow('DB mati')
  })
})

describe('DataRights', () => {
  it('belum anonim: unduh, anonimkan (centang), hapus (ketik HAPUS)', () => {
    const html = renderToStaticMarkup(<DataRights memberId={ID} anonymized={false} />)
    expect(html).toContain(`href="/admin/jemaat/${ID}/data"`)
    expect(html).toContain('name="mengerti"')
    expect(html).toContain('Anonimkan jemaat ini')
    expect(html).toContain('Ketik HAPUS')
  })
  it('sudah anonim: tanpa form anonimkan, hapus tetap ada', () => {
    const html = renderToStaticMarkup(<DataRights memberId={ID} anonymized />)
    expect(html).toContain('sudah dianonimkan')
    expect(html).not.toContain('name="mengerti"')
    expect(html).toContain('Hapus permanen')
  })
})
