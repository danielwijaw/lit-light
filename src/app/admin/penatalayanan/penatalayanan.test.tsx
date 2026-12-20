import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const getMember = vi.fn()
const listAllMembers = vi.fn()
const m = vi.hoisted(() => ({
  listRoles: vi.fn(),
  createRole: vi.fn(),
  deleteRole: vi.fn(),
  listPool: vi.fn(),
  addToPool: vi.fn(),
  removeFromPool: vi.fn(),
  listAssignments: vi.fn(),
  assign: vi.fn(),
  unassign: vi.fn(),
  listAssignmentsRange: vi.fn(),
  lastServedBefore: vi.fn(),
}))
const dev = vi.hoisted(() => ({ blockedOn: vi.fn(), blockedInRange: vi.fn() }))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/members', () => ({
  getMember: (...a: unknown[]) => getMember(...a),
  listAllMembers: (...a: unknown[]) => listAllMembers(...a),
}))
vi.mock('@/lib/data/devices', () =>
  Object.fromEntries(Object.entries(dev).map(([k, f]) => [k, (...a: unknown[]) => f(...a)])),
)
vi.mock('@/lib/data/ministry', () =>
  Object.fromEntries(Object.entries(m).map(([k, f]) => [k, (...a: unknown[]) => f(...a)])),
)
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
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
import { assignAction, generateAction, unassignAction } from './jadwal/actions'
import JadwalPelayan from './jadwal/page'
import {
  addToPoolAction,
  createRoleAction,
  deleteRoleAction,
  removeFromPoolAction,
} from './actions'
import Penatalayanan from './page'
import PeranBaru from './baru/page'

const R = '11111111-1111-4111-8111-111111111111'
const P = '22222222-2222-4222-8222-222222222222'
const A = '33333333-3333-4333-8333-333333333333'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const peran = async (q = {}) =>
  renderToStaticMarkup(await Penatalayanan({ searchParams: Promise.resolve(q) }))
const jadwal = async (q = {}) =>
  renderToStaticMarkup(await JadwalPelayan({ searchParams: Promise.resolve(q) }))

beforeEach(() => {
  for (const f of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    getMember,
    listAllMembers,
    ...Object.values(m),
  ])
    f.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
  authorize.mockResolvedValue({})
  getMember.mockResolvedValue({ id: P, archive: null, anonymizedAt: null })
  listAllMembers.mockResolvedValue([
    { id: P, fullName: 'Budi Santoso' },
    { id: 'p2', fullName: 'Ani Wijaya' },
  ])
  m.listRoles.mockResolvedValue([])
  m.listPool.mockResolvedValue({})
  m.listAssignments.mockResolvedValue([])
  m.listAssignmentsRange.mockResolvedValue([])
  m.lastServedBefore.mockResolvedValue({})
  dev.blockedOn.mockResolvedValue(new Set())
  dev.blockedInRange.mockResolvedValue({})
})

describe('gerbang', () => {
  it('tanpa sesi → masuk; tanpa cabang/izin → galat=izin; galat lain dilempar; izin dicek schedule.manage', async () => {
    getSession.mockResolvedValue(null)
    await expect(createRoleAction(form({}))).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([])
    await expect(createRoleAction(form({}))).rejects.toThrow('galat=izin')
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    authorize.mockRejectedValue(new ForbiddenError('schedule.manage'))
    await expect(createRoleAction(form({}))).rejects.toThrow('galat=izin')
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(createRoleAction(form({}))).rejects.toThrow('DB mati')
    authorize.mockResolvedValue({})
    await expect(createRoleAction(form({ name: 'A', headcount: '1' }))).rejects.toThrow('ok=peran')
    expect(authorize).toHaveBeenLastCalledWith('schedule.manage', 'b1')
  })
})

describe('aksi peran & tim', () => {
  it('buat peran: audit tanpa nama; isian tak sah; nama kembar', async () => {
    m.createRole.mockResolvedValue('ok')
    await expect(createRoleAction(form({ name: 'Singer', headcount: '2' }))).rejects.toThrow(
      '/admin/penatalayanan?ok=peran',
    )
    expect(m.createRole).toHaveBeenCalledWith('b1', { name: 'Singer', headcount: 2 })
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'ministry.role_created',
      targetType: 'ministry_role',
      branchId: 'b1',
      details: { headcount: 2 },
    })
    await expect(createRoleAction(form({ name: '', headcount: '2' }))).rejects.toThrow(
      'galat=isian',
    )
    m.createRole.mockResolvedValue('exists')
    await expect(createRoleAction(form({ name: 'Singer', headcount: '2' }))).rejects.toThrow(
      'galat=ada',
    )
  })
  it('hapus peran', async () => {
    m.deleteRole.mockResolvedValue(true)
    await expect(deleteRoleAction(form({ roleId: R }))).rejects.toThrow('ok=peran_dihapus')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ministry.role_deleted', targetId: R }),
    )
    await expect(deleteRoleAction(form({ roleId: 'x' }))).rejects.toThrow('galat=isian')
    m.deleteRole.mockResolvedValue(false)
    await expect(deleteRoleAction(form({ roleId: R }))).rejects.toThrow('galat=isian')
  })
  it('tambah ke tim: anggota aktif cabang ini saja', async () => {
    m.addToPool.mockResolvedValue('ok')
    await expect(addToPoolAction(form({ roleId: R, memberId: P }))).rejects.toThrow('ok=tim')
    expect(m.addToPool).toHaveBeenCalledWith('b1', R, P)
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ministry.pool_added' }),
    )
    getMember.mockResolvedValue(null)
    await expect(addToPoolAction(form({ roleId: R, memberId: P }))).rejects.toThrow('galat=isian')
    getMember.mockResolvedValue({ archive: { on: 'x', reason: 'pindah' }, anonymizedAt: null })
    await expect(addToPoolAction(form({ roleId: R, memberId: P }))).rejects.toThrow('galat=isian')
    getMember.mockResolvedValue({ archive: null, anonymizedAt: '2026-01-01' })
    await expect(addToPoolAction(form({ roleId: R, memberId: P }))).rejects.toThrow('galat=isian')
    getMember.mockResolvedValue({ archive: null, anonymizedAt: null })
    await expect(addToPoolAction(form({ roleId: 'x', memberId: P }))).rejects.toThrow('galat=isian')
    m.addToPool.mockResolvedValue('already')
    await expect(addToPoolAction(form({ roleId: R, memberId: P }))).rejects.toThrow('galat=ada')
    m.addToPool.mockResolvedValue('not_found')
    await expect(addToPoolAction(form({ roleId: R, memberId: P }))).rejects.toThrow('galat=isian')
  })
  it('keluarkan dari tim memakai tanggal hari ini (WIB)', async () => {
    m.removeFromPool.mockResolvedValue(true)
    await expect(removeFromPoolAction(form({ roleId: R, memberId: P }))).rejects.toThrow('ok=tim')
    expect(m.removeFromPool).toHaveBeenCalledWith(
      'b1',
      R,
      P,
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    )
    await expect(removeFromPoolAction(form({ roleId: R, memberId: 'x' }))).rejects.toThrow(
      'galat=isian',
    )
    m.removeFromPool.mockResolvedValue(false)
    await expect(removeFromPoolAction(form({ roleId: R, memberId: P }))).rejects.toThrow(
      'galat=isian',
    )
  })
})

describe('aksi jadwal', () => {
  const ok = { roleId: R, memberId: P, date: '2026-12-20' }
  it('tugaskan: kembali ke tanggal yang sama; audit hanya tanggal; hasil ditolak → pesan', async () => {
    m.assign.mockResolvedValue('ok')
    await expect(assignAction(form(ok))).rejects.toThrow(
      'REDIRECT:/admin/penatalayanan/jadwal?tanggal=2026-12-20',
    )
    expect(m.assign).toHaveBeenCalledWith('b1', R, P, '2026-12-20')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ministry.assigned', details: { date: '2026-12-20' } }),
    )
    for (const [r, galat] of [
      ['not_in_pool', 'bukan_tim'],
      ['already', 'sudah'],
      ['full', 'penuh'],
      ['not_found', 'isian'],
    ] as const) {
      m.assign.mockResolvedValue(r)
      await expect(assignAction(form(ok))).rejects.toThrow(`tanggal=2026-12-20&galat=${galat}`)
    }
    await expect(assignAction(form({ ...ok, memberId: 'x' }))).rejects.toThrow('galat=isian')
    await expect(assignAction(form({ ...ok, date: '2026-02-30' }))).rejects.toThrow(
      'REDIRECT:/admin/penatalayanan/jadwal?galat=isian',
    )
  })
  it('batalkan tugas', async () => {
    m.unassign.mockResolvedValue(true)
    await expect(unassignAction(form({ id: A, date: '2026-12-20' }))).rejects.toThrow(
      'tanggal=2026-12-20',
    )
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ministry.unassigned', targetId: A }),
    )
    await expect(unassignAction(form({ id: 'x', date: '2026-12-20' }))).rejects.toThrow(
      'galat=isian',
    )
    m.unassign.mockResolvedValue(false)
    await expect(unassignAction(form({ id: A, date: '2026-12-20' }))).rejects.toThrow('galat=isian')
  })
})

describe('halaman peran & tim', () => {
  it('kosong menawarkan contoh; daftar menampilkan tim dengan nama dan calon yang belum masuk', async () => {
    expect(await peran()).toContain('Belum ada peran')
    m.listRoles.mockResolvedValue([{ id: R, name: 'Singer', headcount: 2 }])
    m.listPool.mockResolvedValue({ [R]: [P, 'tidak-aktif'] })
    const html = await peran({ ok: 'tim', galat: 'ada' })
    expect(html).toContain('Singer')
    expect(html).toContain('2 orang per ibadah')
    expect(html).toContain('Budi Santoso')
    expect(html).toContain('Anggota (tidak aktif)')
    expect(html).toContain('Tim diperbarui.')
    expect(html).toContain('Sudah ada')
    expect(html).toContain('<option value="p2">Ani Wijaya</option>')
    expect(html).not.toContain(`<option value="${P}">`)
    m.listPool.mockResolvedValue({})
    expect(await peran()).toContain('Tim belum diisi')
  })
  it('peringatan satu rumah tangga: ringkasan bulan, penanda di hari itu, dan petunjuk di pilihan; tidak menolak', async () => {
    const H = { id: 'h1', name: 'Santoso', address: '' }
    listAllMembers.mockResolvedValue([
      { id: P, fullName: 'Budi Santoso', household: H },
      { id: 'p2', fullName: 'Ani Wijaya', household: H },
      { id: 'p3', fullName: 'Citra Lain', household: null },
    ])
    m.listRoles.mockResolvedValue([{ id: R, name: 'Singer', headcount: 3 }])
    m.listPool.mockResolvedValue({ [R]: [P, 'p2', 'p3'] })
    const day = [{ id: A, roleId: R, memberId: P, serviceDate: '2026-12-20', status: 'pending' }]
    m.listAssignments.mockResolvedValue(day)
    // belum bentrok: hanya petunjuk di pilihan untuk anggota serumah
    m.listAssignmentsRange.mockResolvedValue(day)
    const before = await jadwal({ tanggal: '2026-12-20' })
    expect(before).not.toContain('satu rumah tangga bertugas bersamaan')
    expect(before).toContain('Ani Wijaya (serumah dengan Budi Santoso yang sudah bertugas)')
    expect(before).toContain('<option value="p3">Citra Lain</option>')
    // bentrok di hari lain pada bulan itu muncul di ringkasan, bukan di penanda hari ini
    const other = {
      id: 'x',
      roleId: R,
      memberId: 'p2',
      serviceDate: '2026-12-27',
      status: 'pending',
    }
    const other2 = { ...other, id: 'y', memberId: P }
    m.listAssignmentsRange.mockResolvedValue([...day, other, other2])
    const month = await jadwal({ tanggal: '2026-12-20' })
    expect(m.listAssignmentsRange).toHaveBeenLastCalledWith('b1', '2026-12-01', '2026-12-31')
    expect(month).toContain('satu rumah tangga bertugas bersamaan')
    expect(month).toContain('tanggal=2026-12-27')
    expect(month).not.toContain('yang juga bertugas hari ini')
    // bentrok di hari yang dibuka: penanda di baris penugasan
    const both = [...day, { ...day[0]!, id: 'z', memberId: 'p2' }]
    m.listAssignments.mockResolvedValue(both)
    m.listAssignmentsRange.mockResolvedValue(both)
    const today = await jadwal({ tanggal: '2026-12-20' })
    expect(today).toContain('serumah dengan Ani Wijaya yang juga bertugas hari ini')
    expect(today).toContain('serumah dengan Budi Santoso yang juga bertugas hari ini')
  })
  it('tanpa izin/sesi', async () => {
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await peran()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(peran()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('halaman jadwal', () => {
  it('tanggal bawaan Minggu terdekat; slot, status, pilihan hanya anggota tim yang belum bertugas', async () => {
    m.listRoles.mockResolvedValue([{ id: R, name: 'Singer', headcount: 2 }])
    m.listPool.mockResolvedValue({ [R]: [P, 'p2'] })
    m.listAssignments.mockResolvedValue([
      { id: A, roleId: R, memberId: P, serviceDate: '2026-12-20', status: 'declined' },
    ])
    const html = await jadwal({ tanggal: '2026-12-20', galat: 'penuh' })
    expect(html).toContain('Minggu, 20 Desember 2026')
    expect(html).toContain('(1/2)')
    expect(html).toContain('Budi Santoso · Berhalangan')
    expect(html).toContain('<option value="p2">Ani Wijaya</option>')
    expect(html).not.toContain(`<option value="${P}">`)
    expect(html).toContain('tanggal=2026-12-13')
    expect(html).toContain('tanggal=2026-12-27')
    expect(html).toContain('Peran ini sudah penuh')
    expect(m.listAssignments).toHaveBeenCalledWith('b1', '2026-12-20')
    await jadwal({ tanggal: 'ngawur' })
    expect(m.listAssignments).toHaveBeenLastCalledWith(
      'b1',
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    )
  })
  it('penuh tanpa formulir; tim kosong → petunjuk; tanpa peran → petunjuk', async () => {
    expect(await jadwal()).toContain('Belum ada peran')
    m.listRoles.mockResolvedValue([{ id: R, name: 'Kolektan', headcount: 1 }])
    m.listPool.mockResolvedValue({})
    expect(await jadwal({ tanggal: '2026-12-20' })).toContain('Tidak ada anggota tim yang tersedia')
    m.listPool.mockResolvedValue({ [R]: [P] })
    m.listAssignments.mockResolvedValue([
      { id: A, roleId: R, memberId: P, serviceDate: '2026-12-20', status: 'pending' },
    ])
    const full = await jadwal({ tanggal: '2026-12-20' })
    expect(full).toContain('Belum konfirmasi')
    expect(full).not.toContain('Tugaskan')
  })
  it('tanpa izin/sesi', async () => {
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await jadwal()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(jadwal()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('susun otomatis', () => {
  const roles = [{ id: R, name: 'Singer', headcount: 1 }]
  it('mengisi slot kosong Minggu yang belum lewat, menghormati berhalangan, audit hanya angka', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-17T03:00:00Z'))
    try {
      m.listRoles.mockResolvedValue(roles)
      m.listPool.mockResolvedValue({ [R]: [P, 'p2'] })
      dev.blockedInRange.mockResolvedValue({ '2026-12-20': [P] })
      m.assign.mockResolvedValue('ok')
      await expect(generateAction(form({ month: '2026-12', max: '2' }))).rejects.toThrow(
        'REDIRECT:/admin/penatalayanan/jadwal?tanggal=2026-12-20&ok=susun&isi=2&kurang=0',
      )
      expect(m.listAssignmentsRange).toHaveBeenCalledWith('b1', '2026-12-20', '2026-12-27')
      expect(dev.blockedInRange).toHaveBeenCalledWith([P, 'p2'], '2026-12-20', '2026-12-27')
      expect(m.lastServedBefore).toHaveBeenCalledWith('b1', '2026-12-20')
      expect(m.assign.mock.calls.map((c) => c.slice(1))).toEqual([
        [R, 'p2', '2026-12-20'],
        [R, P, '2026-12-27'],
      ])
      expect(recordAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ministry.generated',
          details: { month: '2026-12', filled: 2, missing: 0 },
        }),
      )
      // satu gagal di basis data (mis. balapan) dan satu slot tak terisi dihitung kurang
      m.assign.mockReset()
      m.assign.mockResolvedValueOnce('full').mockResolvedValue('ok')
      m.listPool.mockResolvedValue({ [R]: [P] })
      await expect(generateAction(form({ month: '2026-12', max: '1' }))).rejects.toThrow(
        'isi=0&kurang=2',
      )
    } finally {
      vi.useRealTimers()
    }
  })
  it('isian tak sah, bulan yang sudah lewat, tanpa izin', async () => {
    await expect(generateAction(form({ month: '2026-13', max: '2' }))).rejects.toThrow(
      'galat=isian',
    )
    await expect(generateAction(form({ month: '2020-01', max: '2' }))).rejects.toThrow(
      'galat=lewat',
    )
    getGrants.mockResolvedValue([])
    await expect(generateAction(form({ month: '2030-01', max: '2' }))).rejects.toThrow('galat=izin')
  })
  it('halaman: formulir hanya bila ada peran; pesan hasil; peringatan berhalangan', async () => {
    expect(await jadwal()).not.toContain('Susun otomatis')
    m.listRoles.mockResolvedValue([{ id: R, name: 'Singer', headcount: 2 }])
    m.listPool.mockResolvedValue({ [R]: [P, 'p2'] })
    m.listAssignments.mockResolvedValue([
      { id: A, roleId: R, memberId: P, serviceDate: '2026-12-20', status: 'pending' },
    ])
    dev.blockedOn.mockResolvedValue(new Set([P, 'p2']))
    const html = await jadwal({ tanggal: '2026-12-20', ok: 'susun', isi: '5', kurang: '2' })
    expect(html).toContain('Susun otomatis sebulan')
    expect(html).toContain('value="2026-12"')
    expect(html).toContain('5 penugasan ditambahkan, 2 slot belum terisi')
    expect(html).toContain('menandai berhalangan di tanggal ini')
    expect(html).toContain('Ani Wijaya (berhalangan)')
    const ok = await jadwal({ tanggal: '2026-12-20', ok: 'susun', isi: 'x', kurang: '0' })
    expect(ok).toContain('0 penugasan ditambahkan.')
  })
})

describe('/admin/penatalayanan/baru', () => {
  const fresh = async (q = {}) =>
    renderToStaticMarkup(await PeranBaru({ searchParams: Promise.resolve(q) }))
  it('formulir peran; galat; tanpa izin; tanpa sesi; galat simpan kembali ke sini', async () => {
    const html = await fresh({ galat: 'ada' })
    expect(html).toContain('Peran baru')
    expect(html).toContain('name="headcount"')
    expect(html).toContain('Sudah ada')
    await expect(createRoleAction(form({ name: '', headcount: '1' }))).rejects.toThrow(
      '/admin/penatalayanan/baru?galat=isian',
    )
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await fresh()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(fresh()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})
