import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const sv = {
  listRequests: vi.fn(),
  setRequestStatus: vi.fn(),
  saveRequestNotes: vi.fn(),
  listTypes: vi.fn(),
  createType: vi.fn(),
  updateType: vi.fn(),
  setTypeActive: vi.fn(),
  deleteType: vi.fn(),
  seedDefaultTypes: vi.fn(),
  applyCompletion: vi.fn(),
  linkRequestMember: vi.fn(),
}
const searchMembers = vi.fn()
const getMember = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/services', () => ({
  listRequests: (...a: unknown[]) => sv.listRequests(...a),
  setRequestStatus: (...a: unknown[]) => sv.setRequestStatus(...a),
  saveRequestNotes: (...a: unknown[]) => sv.saveRequestNotes(...a),
  listTypes: (...a: unknown[]) => sv.listTypes(...a),
  createType: (...a: unknown[]) => sv.createType(...a),
  updateType: (...a: unknown[]) => sv.updateType(...a),
  setTypeActive: (...a: unknown[]) => sv.setTypeActive(...a),
  deleteType: (...a: unknown[]) => sv.deleteType(...a),
  seedDefaultTypes: (...a: unknown[]) => sv.seedDefaultTypes(...a),
  applyCompletion: (...a: unknown[]) => sv.applyCompletion(...a),
  linkRequestMember: (...a: unknown[]) => sv.linkRequestMember(...a),
}))
vi.mock('@/lib/data/members', () => ({
  searchMembers: (...a: unknown[]) => searchMembers(...a),
  getMember: (...a: unknown[]) => getMember(...a),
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
import {
  createTypeAction,
  deleteTypeAction,
  seedTypesAction,
  toggleTypeAction,
  updateTypeAction,
} from '../layanan/actions'
import JenisLayanan from '../layanan/page'
import { linkRequestMemberAction, saveRequestNotesAction, setRequestStatusAction } from './actions'
import AntreanPengajuan from './page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string | string[]>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x)
  return f
}
const typeForm = {
  name: 'Baptis',
  description: '',
  leadDays: '14',
  checklist: 'KK',
  questions: '',
  kind: 'baptis',
}
const req = (o = {}) => ({
  id: ID,
  typeId: 't',
  typeName: 'Baptis Anak',
  applicantName: 'Budi',
  wa: '+6281234567890',
  details: 'Mohon pagi',
  answers: [{ q: 'Nama anak', a: 'Eka' }],
  preferredDate: '2027-01-03',
  status: 'diajukan',
  scheduledOn: null,
  note: 'catatan',
  checklist: ['KK', 'Surat'],
  checked: [1],
  kind: 'baptis',
  leadDays: 30,
  memberId: null,
  createdAt: '2026-12-17T03:00:00.000Z',
  ...o,
})

beforeEach(() => {
  for (const m of [getSession, getGrants, authorize, recordAudit, ...Object.values(sv)])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
  authorize.mockResolvedValue({})
  sv.listRequests.mockResolvedValue([])
  sv.listTypes.mockResolvedValue([])
  sv.setRequestStatus.mockResolvedValue('ok')
  sv.saveRequestNotes.mockResolvedValue(true)
  sv.createType.mockResolvedValue('ok')
  sv.updateType.mockResolvedValue('ok')
  sv.setTypeActive.mockResolvedValue(true)
  sv.deleteType.mockResolvedValue('ok')
  sv.seedDefaultTypes.mockResolvedValue(8)
  sv.applyCompletion.mockResolvedValue('none')
  sv.linkRequestMember.mockResolvedValue(true)
  searchMembers.mockReset().mockResolvedValue([])
  getMember.mockReset().mockResolvedValue({ id: 'm' })
})

describe('aksi pengajuan', () => {
  it('ubah status: izin → ubah → audit hanya id + status', async () => {
    await expect(
      setRequestStatusAction(form({ id: ID, status: 'dijadwalkan', scheduledOn: '2027-01-10' })),
    ).rejects.toThrow('REDIRECT:/admin/pengajuan')
    expect(authorize).toHaveBeenCalledWith('service_request.manage', 'b1')
    expect(sv.setRequestStatus).toHaveBeenCalledWith('b1', ID, 'dijadwalkan', '2027-01-10')
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'service.request_status_changed',
      targetType: 'service_request',
      targetId: ID,
      branchId: 'b1',
      details: { status: 'dijadwalkan' },
    })
  })
  it('ditolak: tanpa sesi/cabang/izin, galat lain, isian, tanggal wajib, alur salah', async () => {
    const run = () => setRequestStatusAction(form({ id: ID, status: 'diverifikasi' }))
    getSession.mockResolvedValue(null)
    await expect(run()).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([])
    await expect(run()).rejects.toThrow('galat=izin')
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    authorize.mockRejectedValue(new ForbiddenError('service_request.manage'))
    await expect(run()).rejects.toThrow('galat=izin')
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(run()).rejects.toThrow('DB mati')
    authorize.mockResolvedValue({})
    await expect(setRequestStatusAction(form({ id: 'x', status: 'selesai' }))).rejects.toThrow(
      'galat=isian',
    )
    sv.setRequestStatus.mockResolvedValue('need_date')
    await expect(run()).rejects.toThrow('galat=tanggal')
    sv.setRequestStatus.mockResolvedValue('bad_transition')
    await expect(run()).rejects.toThrow('galat=isian')
    expect(recordAudit).not.toHaveBeenCalled()
  })
  it('catatan: simpan + audit jumlah centang saja; tak sah/tak ditemukan ditolak', async () => {
    await expect(
      saveRequestNotesAction(form({ id: ID, note: 'sudah telepon', checked: ['0', '1'] })),
    ).rejects.toThrow('REDIRECT:/admin/pengajuan')
    expect(sv.saveRequestNotes).toHaveBeenCalledWith('b1', ID, 'sudah telepon', [0, 1])
    expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({ details: { checked: 2 } }))
    await expect(saveRequestNotesAction(form({ id: ID, checked: '99' }))).rejects.toThrow(
      'galat=isian',
    )
    sv.saveRequestNotes.mockResolvedValue(false)
    await expect(saveRequestNotesAction(form({ id: ID, note: '' }))).rejects.toThrow('galat=isian')
  })
})

describe('selesai → jemaat dan tautan', () => {
  it('selesai: hasil penerapan tercatat di audit dan dialihkan dengan pesan', async () => {
    for (const [applied, ok] of [
      ['filled', 'ok=jemaat'],
      ['already', 'ok=sudahada'],
      ['none', 'ok=selesai'],
    ] as const) {
      recordAudit.mockReset()
      sv.applyCompletion.mockResolvedValue(applied)
      await expect(setRequestStatusAction(form({ id: ID, status: 'selesai' }))).rejects.toThrow(ok)
      expect(recordAudit).toHaveBeenCalledTimes(applied === 'none' ? 1 : 2)
      for (const [e] of recordAudit.mock.calls)
        expect((e as { action: string }).action).toMatch(/^[a-z]+(\.[a-z_]+)+$/)
    }
    expect(recordAudit).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'service.request_status_changed' }),
    )
  })
  it('tautan: audit hanya penanda; jemaat harus ada di cabang; lepas dengan kosong', async () => {
    const M = '22222222-2222-4222-8222-222222222222'
    await expect(linkRequestMemberAction(form({ id: ID, memberId: M }))).rejects.toThrow(
      'REDIRECT:/admin/pengajuan',
    )
    expect(sv.linkRequestMember).toHaveBeenCalledWith('b1', ID, M)
    expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({ details: { linked: true } }))
    await expect(linkRequestMemberAction(form({ id: ID, memberId: '' }))).rejects.toThrow(
      'REDIRECT:/admin/pengajuan',
    )
    expect(sv.linkRequestMember).toHaveBeenLastCalledWith('b1', ID, null)
    await expect(linkRequestMemberAction(form({ id: 'x', memberId: M }))).rejects.toThrow(
      'galat=isian',
    )
    await expect(linkRequestMemberAction(form({ id: ID, memberId: 'x' }))).rejects.toThrow(
      'galat=isian',
    )
    getMember.mockResolvedValue(null)
    await expect(linkRequestMemberAction(form({ id: ID, memberId: M }))).rejects.toThrow(
      'galat=isian',
    )
    getMember.mockResolvedValue({ id: M })
    sv.linkRequestMember.mockResolvedValue(false)
    await expect(linkRequestMemberAction(form({ id: ID, memberId: M }))).rejects.toThrow(
      'galat=isian',
    )
  })
  it('halaman: pesan ok, peringatan lead time, pencarian & tautan, kabari WA', async () => {
    const render = async (q = {}) =>
      renderToStaticMarkup(await AntreanPengajuan({ searchParams: Promise.resolve(q) }))
    sv.listRequests.mockResolvedValue([req({ preferredDate: '2026-12-20' })])
    searchMembers.mockResolvedValue([
      { id: 'm1', fullName: 'Siti Contoh', householdName: 'Keluarga A' },
    ])
    const html = await render({ ok: 'jemaat', req: ID, cari: 'Siti' })
    expect(html).toContain('sudah dicatat di data jemaat')
    expect(html).toContain('kurang dari 30 hari')
    expect(html).toContain('Tautkan: Siti Contoh (Keluarga A)')
    expect(html).toContain('mengisi tanggal baptis')
    expect(html).toContain('Kabari lewat WhatsApp')
    expect(html).toContain('berstatus%20Diajukan')
    expect(searchMembers).toHaveBeenCalledWith('b1', 'Siti')
    expect(await render({ req: ID, cari: 'S' })).not.toContain('Tautkan: ')
    expect(await render({ ok: 'zzz' })).not.toContain('role="status"')
    sv.listRequests.mockResolvedValue([
      req({ memberId: 'm1', status: 'dijadwalkan', scheduledOn: '2027-01-10' }),
    ])
    const linked = await render()
    expect(linked).toContain('Lepas tautan')
    expect(linked).toContain('(2027-01-10)')
    sv.listRequests.mockResolvedValue([req({ kind: 'lainnya', preferredDate: null })])
    expect(await render()).not.toContain('Tautkan ke jemaat')
  })
})

describe('halaman antrean pengajuan', () => {
  const render = async (q = {}) =>
    renderToStaticMarkup(await AntreanPengajuan({ searchParams: Promise.resolve(q) }))
  it('kosong, galat, dan daftar dengan formulir sesuai alur', async () => {
    expect(await render()).toContain('Belum ada pengajuan')
    expect(await render({ galat: 'tanggal' })).toContain('wajib memakai tanggal')
    expect(await render({ galat: 'x' })).toContain('Terjadi kesalahan')
    sv.listRequests.mockResolvedValue([
      req(),
      req({
        id: '22222222-2222-4222-8222-222222222222',
        status: 'selesai',
        scheduledOn: '2027-01-10',
        preferredDate: null,
        details: '',
      }),
    ])
    const html = await render()
    expect(html).toContain('Baptis Anak')
    expect(html).toContain('https://wa.me/6281234567890')
    expect(html).toContain('Mohon pagi')
    expect(html).toContain('Diharapkan: 2027-01-03')
    expect(html).toContain('Dijadwalkan: 2027-01-10')
    expect(html).toContain('<option value="diverifikasi">')
    expect(html).not.toContain('<option value="selesai">')
    expect(html.match(/Simpan status/g)).toHaveLength(1)
  })
  it('tanpa sesi → masuk; tanpa izin → pesan', async () => {
    getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await render()).toContain('belum diizinkan')
    getGrants.mockResolvedValue([])
    expect(await render()).toContain('belum diizinkan')
  })
})

describe('jenis layanan admin', () => {
  it('buat/ubah/aktifkan/hapus/contoh: izin → aksi → audit tanpa isi', async () => {
    await expect(createTypeAction(form(typeForm))).rejects.toThrow('REDIRECT:/admin/layanan')
    expect(sv.createType).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ name: 'Baptis', checklist: ['KK'] }),
    )
    await expect(updateTypeAction(form({ ...typeForm, id: ID }))).rejects.toThrow(
      'REDIRECT:/admin/layanan',
    )
    await expect(toggleTypeAction(form({ id: ID, active: '1' }))).rejects.toThrow(
      'REDIRECT:/admin/layanan',
    )
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'service.type_toggled', details: { active: true } }),
    )
    await expect(deleteTypeAction(form({ id: ID }))).rejects.toThrow('REDIRECT:/admin/layanan')
    await expect(seedTypesAction()).rejects.toThrow('REDIRECT:/admin/layanan')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'service.type_seeded', details: { added: 8 } }),
    )
    expect(recordAudit).toHaveBeenCalledTimes(5)
    // format aksi audit sungguhan (mock recordAudit tidak memeriksanya)
    for (const [e] of recordAudit.mock.calls)
      expect((e as { action: string }).action).toMatch(/^[a-z]+(\.[a-z_]+)+$/)
  })
  it('penolakan: isian, kembar, tak ditemukan, dipakai, tanpa izin', async () => {
    await expect(createTypeAction(form({ ...typeForm, name: '' }))).rejects.toThrow('galat=isian')
    sv.createType.mockResolvedValue('exists')
    await expect(createTypeAction(form(typeForm))).rejects.toThrow('galat=ada')
    await expect(updateTypeAction(form({ ...typeForm, id: 'x' }))).rejects.toThrow('galat=isian')
    sv.updateType.mockResolvedValue('exists')
    await expect(updateTypeAction(form({ ...typeForm, id: ID }))).rejects.toThrow('galat=ada')
    sv.updateType.mockResolvedValue('not_found')
    await expect(updateTypeAction(form({ ...typeForm, id: ID }))).rejects.toThrow('galat=isian')
    await expect(toggleTypeAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
    sv.setTypeActive.mockResolvedValue(false)
    await expect(toggleTypeAction(form({ id: ID }))).rejects.toThrow('galat=isian')
    await expect(deleteTypeAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
    sv.deleteType.mockResolvedValue('in_use')
    await expect(deleteTypeAction(form({ id: ID }))).rejects.toThrow('galat=dipakai')
    sv.deleteType.mockResolvedValue('not_found')
    await expect(deleteTypeAction(form({ id: ID }))).rejects.toThrow('galat=isian')
    getGrants.mockResolvedValue([])
    await expect(seedTypesAction()).rejects.toThrow('galat=izin')
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    authorize.mockRejectedValue(new ForbiddenError('service_request.manage'))
    await expect(seedTypesAction()).rejects.toThrow('galat=izin')
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(seedTypesAction()).rejects.toThrow('DB mati')
    getSession.mockResolvedValue(null)
    await expect(seedTypesAction()).rejects.toThrow('REDIRECT:/admin/masuk')
    expect(recordAudit).not.toHaveBeenCalled()
  })
  it('halaman: daftar jenis, nonaktif bertanda, galat, tanpa izin', async () => {
    const render = async (q = {}) =>
      renderToStaticMarkup(await JenisLayanan({ searchParams: Promise.resolve(q) }))
    sv.listTypes.mockResolvedValue([
      {
        id: ID,
        name: 'Baptis',
        description: 'd',
        leadDays: 7,
        checklist: ['KK'],
        questions: ['Q'],
        active: true,
      },
      {
        id: 'b',
        name: 'Sidi',
        description: '',
        leadDays: 0,
        checklist: [],
        questions: [],
        active: false,
      },
    ])
    const html = await render({ galat: 'dipakai' })
    expect(html).toContain('Baptis')
    expect(html).toContain('Sidi (nonaktif)')
    expect(html).toContain('Nonaktifkan')
    expect(html).toContain('Aktifkan')
    expect(html).toContain('sudah punya pengajuan')
    expect(await render({ galat: 'x' })).toContain('Terjadi kesalahan')
    getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([])
    expect(await render()).toContain('belum diizinkan')
  })
})
