import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const members = {
  listMembers: vi.fn(),
  pageMembers: vi.fn(),
  searchMembers: vi.fn(),
  getMember: vi.fn(),
  listHouseholds: vi.fn(),
  createMember: vi.fn(),
  updateMember: vi.fn(),
  memberBranches: vi.fn(),
}
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
const listDevices = vi.fn()
vi.mock('@/lib/data/devices', () => ({ listDevices: (...a: unknown[]) => listDevices(...a) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/members', () => ({
  listMembers: (...a: unknown[]) => members.listMembers(...a),
  pageMembers: (...a: unknown[]) => members.pageMembers(...a),
  searchMembers: (...a: unknown[]) => members.searchMembers(...a),
  getMember: (...a: unknown[]) => members.getMember(...a),
  listHouseholds: (...a: unknown[]) => members.listHouseholds(...a),
  createMember: (...a: unknown[]) => members.createMember(...a),
  updateMember: (...a: unknown[]) => members.updateMember(...a),
  memberBranches: (...a: unknown[]) => members.memberBranches(...a),
}))
const family = {
  getFamily: vi.fn(),
  listLinkOptions: vi.fn(),
  listConsents: vi.fn(),
}
vi.mock('@/lib/data/family', () => ({
  getFamily: (...a: unknown[]) => family.getFamily(...a),
  listLinkOptions: (...a: unknown[]) => family.listLinkOptions(...a),
  listConsents: (...a: unknown[]) => family.listConsents(...a),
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
import { searchMembersAction, saveMemberAction } from './actions'
import DaftarJemaat from './page'
import JemaatBaru from './baru/page'
import DetailJemaat from './[id]/page'
import SuntingJemaat from './[id]/sunting/page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const row = (o = {}) => ({
  id: ID,
  fullName: 'Andi Contoh',
  nickname: '',
  sex: 'L',
  birthDay: 3,
  birthMonth: 5,
  birthYear: 1978,
  wa: '',
  lifeStatus: 'hidup',
  baptizedOn: null,
  sidiOn: null,
  marriedOn: null,
  branchStatus: 'tetap',
  household: { id: ID, name: 'Keluarga Contoh', address: 'Jl. Fiktif 1' },
  anonymizedAt: null,
  archive: null,
  ...o,
})
const item = (o = {}) => ({
  id: ID,
  fullName: 'Andi Contoh',
  nickname: '',
  lifeStatus: 'hidup',
  branchStatus: 'tetap',
  householdName: 'Keluarga Contoh',
  ...o,
})
const list = async (q = {}) =>
  renderToStaticMarkup(await DaftarJemaat({ searchParams: Promise.resolve(q) }))
const baru = async (q = {}) =>
  renderToStaticMarkup(await JemaatBaru({ searchParams: Promise.resolve(q) }))
const sunting = async (id = ID, q = {}) =>
  renderToStaticMarkup(
    await SuntingJemaat({ params: Promise.resolve({ id }), searchParams: Promise.resolve(q) }),
  )
const detail = async (id = ID, q = {}) =>
  renderToStaticMarkup(
    await DetailJemaat({ params: Promise.resolve({ id }), searchParams: Promise.resolve(q) }),
  )

beforeEach(() => {
  listDevices.mockReset()
  listDevices.mockResolvedValue([])
  for (const m of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    ...Object.values(members),
    ...Object.values(family),
  ])
    m.mockReset()
  members.memberBranches.mockResolvedValue([])
  family.getFamily.mockResolvedValue({
    parents: [],
    children: [],
    spouses: [],
    siblings: [],
    grandparents: [],
    grandchildren: [],
  })
  family.listLinkOptions.mockResolvedValue([])
  family.listConsents.mockResolvedValue([])
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  authorize.mockResolvedValue({})
  members.listMembers.mockResolvedValue({ items: [item()], next: null })
  members.pageMembers.mockResolvedValue({ items: [item()], count: 1 })
  members.listHouseholds.mockResolvedValue([{ id: ID, name: 'Keluarga Contoh' }])
  members.getMember.mockResolvedValue(row())
})

describe('/admin/jemaat (daftar)', () => {
  it('tanpa sesi → masuk; bendahara tanpa member.read → pesan', async () => {
    getSession.mockResolvedValue(null)
    await expect(list()).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await list()).toContain('belum diizinkan melihat data jemaat')
    expect(members.pageMembers).not.toHaveBeenCalled()
  })
  it('daftar bertabel, tombol tambah (member.write), pencarian, dan nomor halaman', async () => {
    members.pageMembers.mockResolvedValue({
      items: [
        item(),
        item({
          id: '22222222-2222-4222-8222-222222222222',
          fullName: 'Bapak',
          householdName: '',
          lifeStatus: 'meninggal',
          branchStatus: 'simpatisan',
        }),
      ],
      count: 45,
    })
    const html = await list({ galat: 'izin' })
    expect(html).toContain('Andi Contoh')
    expect(html).toContain('Keluarga Contoh')
    expect(html).toContain('Simpatisan')
    expect(html).toContain('Almarhum/ah')
    expect(html).toContain('<table')
    expect(html).toContain('Tambah jemaat')
    expect(html).toContain('href="/admin/jemaat/impor"')
    expect(html).toContain('href="/admin/jemaat/ekspor"')
    expect(html).toContain('role="search"')
    expect(html).toContain('Menampilkan 1–20 dari 45 jemaat')
    expect(html).toContain('href="/admin/jemaat?hal=2"')
    expect(html).toContain('belum diizinkan melakukan itu')
  })
  it('Gembala dapat melihat tetapi tidak menambah; nomor halaman dijepit; kosong', async () => {
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    members.pageMembers.mockResolvedValue({ items: [], count: 0 })
    const html = await list({ hal: 'abc' })
    expect(html).not.toContain('Tambah jemaat')
    expect(html).not.toContain('Impor CSV')
    expect(html).not.toContain('Ekspor CSV')
    expect(html).toContain('Belum ada jemaat tercatat')
    expect(members.pageMembers).toHaveBeenCalledWith('b1', 1, 20)
    members.pageMembers.mockResolvedValue({ items: [item()], count: 45 })
    await list({ hal: '99' })
    expect(members.pageMembers).toHaveBeenLastCalledWith('b1', 3, 20)
  })
  it('pesan galat tak dikenal', async () => {
    expect(await list({ galat: 'aneh' })).toContain('Terjadi kesalahan')
  })
})

describe('/admin/jemaat/baru dan /[id]', () => {
  it('form tambah: tanpa kolom NIK/KK/KTP; galat ditampilkan; tanpa izin → pesan', async () => {
    const html = await baru({ galat: 'rumah' })
    expect(html).toContain('name="fullName"')
    expect(html).toContain('Tambah jemaat')
    expect(html).toContain('Keluarga Contoh')
    expect(html).toContain('tidak ditemukan di cabang ini')
    expect(html.toLowerCase()).not.toMatch(/\bnik\b|\bktp\b|kartu keluarga/)
    expect(await baru({ galat: 'x' })).toContain('Terjadi kesalahan')
    getSession.mockResolvedValue(null)
    await expect(baru()).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    expect(await baru()).toContain('belum diizinkan menambah')
  })
  it('detail: ringkasan, usia, form terisi, status', async () => {
    const html = await detail(ID, { ok: 'dibuat' })
    expect(html).toContain('Andi Contoh')
    expect(html).toContain('3 Mei 1978')
    expect(html).toContain('tahun)')
    expect(html).toContain('Jemaat ditambahkan.')
    expect(html).toContain(`href="/admin/jemaat/${ID}/sunting"`)
    expect(html).toContain('Jl. Fiktif 1')
    expect(await detail(ID, { ok: 'diubah', galat: 'isian' })).toContain('Perubahan tersimpan.')
  })
  it('detail anak: catatan persetujuan; tanpa tanggal lahir/rumah tangga; galat tak dikenal', async () => {
    const year = new Date().getUTCFullYear() - 5
    expect(await detail(ID, {})).not.toContain('Anak di bawah 18')
    members.getMember.mockResolvedValue(row({ birthYear: year }))
    expect(await detail()).toContain('Anak di bawah 18 tahun')
    members.getMember.mockResolvedValue(
      row({ birthDay: null, birthMonth: null, birthYear: null, household: null }),
    )
    const html = await detail(ID, { galat: 'zzz' })
    expect(html).not.toContain('Lahir')
    expect(html).not.toContain('Rumah tangga</dt>')
    expect(html).toContain('Terjadi kesalahan')
  })
  it('detail: Gembala hanya melihat; tidak ditemukan / id tak sah → 404; tanpa izin', async () => {
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    expect(await detail()).toContain('hanya dapat melihat')
    members.getMember.mockResolvedValue(null)
    await expect(detail()).rejects.toThrow('NOT_FOUND')
    members.getMember.mockClear()
    await expect(detail('bukan-id')).rejects.toThrow('NOT_FOUND')
    expect(members.getMember).not.toHaveBeenCalled()
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await detail()).toContain('belum diizinkan melihat')
    getSession.mockResolvedValue(null)
    await expect(detail()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('saveMemberAction', () => {
  const valid = (o: Record<string, string> = {}) => form({ fullName: 'Budi', ...o })
  it('tambah: authz member.write → simpan → audit tanpa data pribadi → ke detail', async () => {
    members.createMember.mockResolvedValue({ ok: true, id: ID })
    await expect(saveMemberAction(valid({ wa: '0812-3456-7890' }))).rejects.toThrow(
      `REDIRECT:/admin/jemaat/${ID}?ok=dibuat`,
    )
    expect(authorize).toHaveBeenCalledWith('member.write', 'b1')
    expect(members.createMember).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ fullName: 'Budi', wa: '6281234567890' }),
    )
    const audit = recordAudit.mock.calls[0][0]
    expect(audit).toMatchObject({
      action: 'member.created',
      targetType: 'member',
      targetId: ID,
      branchId: 'b1',
    })
    expect(JSON.stringify(audit)).not.toContain('Budi')
    expect(JSON.stringify(audit)).not.toContain('6281234567890')
  })
  it('ubah: memanggil updateMember dengan id', async () => {
    members.updateMember.mockResolvedValue({ ok: true, id: ID })
    await expect(saveMemberAction(valid({ id: ID }))).rejects.toThrow(`?ok=diubah`)
    expect(members.updateMember).toHaveBeenCalledWith('b1', ID, expect.anything())
    expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'member.updated' }))
  })
  it('isian salah → kembali dengan galat, tidak menyimpan', async () => {
    await expect(saveMemberAction(form({ fullName: '' }))).rejects.toThrow(
      'REDIRECT:/admin/jemaat/baru?galat=isian',
    )
    await expect(saveMemberAction(valid({ id: ID, wa: '12' }))).rejects.toThrow(
      `/admin/jemaat/${ID}/sunting?galat=isian`,
    )
    await expect(saveMemberAction(valid({ id: 'bukan-uuid' }))).rejects.toThrow(
      'REDIRECT:/admin/jemaat?galat=isian',
    )
    expect(members.createMember).not.toHaveBeenCalled()
    expect(members.updateMember).not.toHaveBeenCalled()
  })
  it('rumah tangga tidak sah / jemaat tidak ditemukan', async () => {
    members.createMember.mockResolvedValue({ ok: false, reason: 'household' })
    await expect(saveMemberAction(valid())).rejects.toThrow('/admin/jemaat/baru?galat=rumah')
    members.updateMember.mockResolvedValue({ ok: false, reason: 'not_found' })
    await expect(saveMemberAction(valid({ id: ID }))).rejects.toThrow(
      `/admin/jemaat/${ID}/sunting?galat=isian`,
    )
    expect(recordAudit).not.toHaveBeenCalled()
  })
  it('tanpa sesi, tanpa cabang, tanpa izin, galat tak terduga', async () => {
    getSession.mockResolvedValue(null)
    await expect(saveMemberAction(valid())).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([])
    await expect(saveMemberAction(valid())).rejects.toThrow('/admin/jemaat/baru?galat=izin')
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    authorize.mockRejectedValue(new ForbiddenError('member.write'))
    await expect(saveMemberAction(valid())).rejects.toThrow('galat=izin')
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(saveMemberAction(valid())).rejects.toThrow('DB mati')
    expect(members.createMember).not.toHaveBeenCalled()
  })
})

describe('searchMembersAction', () => {
  const prev = { searched: false, items: [] }
  it('mencari dengan authz member.read dan memangkas spasi', async () => {
    members.searchMembers.mockResolvedValue([item()])
    expect(await searchMembersAction(prev, form({ q: '  andi ' }))).toEqual({
      searched: true,
      items: [item()],
    })
    expect(authorize).toHaveBeenCalledWith('member.read', 'b1')
    expect(members.searchMembers).toHaveBeenCalledWith('b1', 'andi')
  })
  it('kata kosong / terlalu panjang → isian; tanpa izin / cabang → izin; tanpa sesi → masuk', async () => {
    expect((await searchMembersAction(prev, form({ q: ' ' }))).error).toBe('isian')
    expect((await searchMembersAction(prev, form({ q: 'x'.repeat(81) }))).error).toBe('isian')
    expect(members.searchMembers).not.toHaveBeenCalled()
    authorize.mockRejectedValue(new ForbiddenError('member.read'))
    expect((await searchMembersAction(prev, form({ q: 'a' }))).error).toBe('izin')
    getGrants.mockResolvedValue([])
    expect((await searchMembersAction(prev, form({ q: 'a' }))).error).toBe('izin')
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(searchMembersAction(prev, form({ q: 'a' }))).rejects.toThrow('DB mati')
    getSession.mockResolvedValue(null)
    await expect(searchMembersAction(prev, form({ q: 'a' }))).rejects.toThrow(
      'REDIRECT:/admin/masuk',
    )
  })
})

describe('/admin/jemaat/[id] keluarga & persetujuan', () => {
  it('memuat keluarga, pilihan tautan, dan persetujuan; pesan hasil baru', async () => {
    family.getFamily.mockResolvedValue({
      parents: [{ personId: ID, edgeId: ID, subtype: 'kandung', fullName: 'Ayah Contoh' }],
      children: [],
      spouses: [],
      siblings: [],
      grandparents: [],
      grandchildren: [],
    })
    family.listLinkOptions.mockResolvedValue([{ personId: ID, fullName: 'Pilihan Satu' }])
    const html = await detail(ID, { ok: 'setuju' })
    expect(html).toContain('Ayah Contoh')
    expect(html).toContain('Pilihan Satu')
    expect(html).toContain('Persetujuan dicatat.')
    expect(family.listLinkOptions).toHaveBeenCalledWith('b1', ID)
    expect(await detail(ID, { galat: 'wali' })).toContain('orang tua atau wali yang sudah tertaut')
    expect(await detail(ID, { ok: 'tidak-dikenal' })).toContain('Tersimpan.')
  })
  it('anak: wali pilihan = orang tua tertaut', async () => {
    members.getMember.mockResolvedValue(row({ birthYear: new Date().getUTCFullYear() - 5 }))
    family.getFamily.mockResolvedValue({
      parents: [{ personId: ID, edgeId: ID, subtype: 'wali', fullName: 'Wali Contoh' }],
      children: [],
      spouses: [],
      siblings: [],
      grandparents: [],
      grandchildren: [],
    })
    expect(await detail()).toContain('name="grantedBy"')
  })
  it('Gembala (hanya lihat): pilihan tautan tidak dimuat', async () => {
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    await detail()
    expect(family.listLinkOptions).not.toHaveBeenCalled()
  })
})

describe('/admin/jemaat/[id] hak data', () => {
  it('Admin Gereja melihat bagian hak data; Sekretaris tidak', async () => {
    expect(await detail()).toContain('Data pribadi dan hak jemaat')
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    const html = await detail()
    expect(html).not.toContain('Data pribadi dan hak jemaat')
    expect(html).toContain('/sunting')
  })
  it('jemaat anonim: form ubah tidak tampil, ada catatan; pesan hasil baru', async () => {
    members.getMember.mockResolvedValue(
      row({ fullName: 'Anggota anonim', anonymizedAt: '2026-12-17T00:00:00Z' }),
    )
    const html = await detail(ID, { ok: 'anonim', galat: 'konfirmasi' })
    expect(html).not.toContain('/sunting"')
    expect(html).toContain('tidak dapat diubah')
    expect(html).toContain('Jemaat dianonimkan')
    expect(html).toContain('ketik HAPUS')
    expect(await detail(ID, { galat: 'anonim' })).toContain('sudah dianonimkan')
  })
  it('daftar menampilkan pesan setelah hapus', async () => {
    expect(await list({ ok: 'dihapus' })).toContain('dihapus permanen')
    expect(await list({ ok: 'lain' })).toContain('Tersimpan.')
  })
})

describe('/admin/jemaat/[id] arsip', () => {
  it('Sekretaris melihat bagian Arsip; peran baca saja tidak', async () => {
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await detail()).toContain('>Arsipkan<')
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    expect(await detail()).not.toContain('>Arsipkan<')
  })
  it('bagian HP jemaat hanya untuk yang boleh menulis dan jemaat aktif; perangkat dimuat', async () => {
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    listDevices.mockResolvedValue([{ id: 'd1', createdAt: '2026-12-10T00:00:00.000Z' }])
    const html = await detail()
    expect(html).toContain('Buat tautan sambung HP')
    expect(html).toContain('HP tersambung sejak 2026-12-10')
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    expect(await detail()).not.toContain('Buat tautan sambung HP')
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    members.getMember.mockResolvedValue(row({ archive: { on: '2026-11-01', reason: 'pindah' } }))
    expect(await detail()).not.toContain('Buat tautan sambung HP')
  })
  it('jemaat diarsipkan: formulir ubah hilang, ada Pulihkan, pesan hasil', async () => {
    members.getMember.mockResolvedValue(row({ archive: { on: '2026-11-01', reason: 'pindah' } }))
    const html = await detail(ID, { ok: 'diarsipkan', galat: 'arsip' })
    expect(html).not.toContain('/sunting"')
    expect(html).toContain('Pulihkan ke daftar aktif')
    expect(html).toContain('Jemaat yang diarsipkan tidak dapat diubah')
    expect(html).toContain('Jemaat diarsipkan.')
    expect(html).toContain('Status arsip jemaat ini sudah berubah')
    expect(await detail(ID, { ok: 'dipulihkan' })).toContain('dipulihkan ke daftar aktif')
  })
})

describe('/admin/jemaat/[id] lintas cabang', () => {
  it('Admin Gereja melihat keanggotaan dan pilihan cabang tujuan; Sekretaris tidak', async () => {
    members.memberBranches.mockResolvedValue([{ branchId: 'b1', status: 'tetap', archived: false }])
    const html = await detail()
    expect(html).toContain('Cabang Pusat — Jemaat tetap')
    expect(html).toContain('Pindahkan ke cabang lain')
    expect(html).toContain('Cabang Timur')
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await detail()).not.toContain('Pindahkan ke cabang lain')
  })
  it('tanpa tujuan bila sudah aktif di cabang lain atau diarsipkan; daftar menampilkan pesan pindah', async () => {
    members.memberBranches.mockResolvedValue([
      { branchId: 'b1', status: 'tetap', archived: false },
      { branchId: 'b2', status: 'tetap', archived: false },
    ])
    expect(await detail()).not.toContain('Pindahkan ke cabang lain')
    members.memberBranches.mockResolvedValue([{ branchId: 'b1', status: 'tetap', archived: false }])
    members.getMember.mockResolvedValue(row({ archive: { on: '2026-11-01', reason: 'pindah' } }))
    expect(await detail()).not.toContain('Pindahkan ke cabang lain')
    expect(await detail(ID, { galat: 'tujuan' })).toContain('Cabang tujuan tidak sah')
    expect(await detail(ID, { galat: 'ada' })).toContain('sudah aktif di cabang itu')
    expect(await detail(ID, { ok: 'cabang' })).toContain('didaftarkan juga')
    expect(await list({ ok: 'dipindah' })).toContain('dipindahkan ke cabang tujuan')
  })
})

describe('/admin/jemaat/[id]/sunting', () => {
  it('formulir terisi dengan galat; ditolak untuk peran baca, anonim, arsip; 404', async () => {
    const html = await sunting(ID, { galat: 'rumah' })
    expect(html).toContain('value="Andi Contoh"')
    expect(html).toContain('Simpan perubahan')
    expect(html).toContain('Rumah tangga yang dipilih')
    members.getMember.mockResolvedValue(row({ anonymizedAt: '2026-12-17T00:00:00Z' }))
    expect(await sunting()).toContain('sudah dianonimkan')
    members.getMember.mockResolvedValue(row({ archive: { on: '2026-11-01', reason: 'pindah' } }))
    expect(await sunting()).toContain('diarsipkan')
    members.getMember.mockResolvedValue(null)
    await expect(sunting()).rejects.toThrow()
    await expect(sunting('x')).rejects.toThrow()
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await sunting()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(sunting()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})
