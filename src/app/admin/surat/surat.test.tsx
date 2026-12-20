import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BUILTIN_FORMATS } from '@/lib/letters/builtin'

const h = vi.hoisted(() => ({
  Forbidden: class Forbidden extends Error {},
  getSession: vi.fn(),
  getGrants: vi.fn(),
  managedBranchId: vi.fn(),
  authorize: vi.fn(),
  getMember: vi.fn(),
  getChurchProfile: vi.fn(),
  getFamily: vi.fn(),
  listFormats: vi.fn(),
  getFormat: vi.fn(),
  createFormat: vi.fn(),
  updateFormat: vi.fn(),
  deleteFormat: vi.fn(),
  recordAudit: vi.fn(),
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
vi.mock('@/lib/data/members', () => ({ getMember: (...a: unknown[]) => h.getMember(...a) }))
vi.mock('@/lib/data/church', () => ({ getChurchProfile: () => h.getChurchProfile() }))
vi.mock('@/lib/data/family', () => ({ getFamily: (...a: unknown[]) => h.getFamily(...a) }))
vi.mock('@/lib/data/letters', () => ({
  listFormats: (...a: unknown[]) => h.listFormats(...a),
  getFormat: (...a: unknown[]) => h.getFormat(...a),
  createFormat: (...a: unknown[]) => h.createFormat(...a),
  updateFormat: (...a: unknown[]) => h.updateFormat(...a),
  deleteFormat: (...a: unknown[]) => h.deleteFormat(...a),
}))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => h.recordAudit(e) }))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
  notFound: () => {
    throw new Error('NOTFOUND')
  },
}))

import CetakSurat from './[id]/page'
import FormatSurat from './format/page'
import DetailFormat from './format/[id]/page'
import { copyFormatAction, deleteFormatAction, saveFormatAction } from './format/actions'

const B = '00000000-0000-4000-8000-0000000000b1'
const M = '00000000-0000-4000-8000-0000000000a1'
const T = '00000000-0000-4000-8000-0000000000c1'
const SEK = [{ role: 'secretary', branchId: B }]
const ADMIN = [{ role: 'church_admin', branchId: null }]
const MEMBER = {
  id: M,
  fullName: 'Budi Santoso',
  baptizedOn: '2020-05-03',
  sidiOn: null,
  marriedOn: '2022-02-02',
  anonymizedAt: null,
}
const STORED = { ...BUILTIN_FORMATS[0]!, id: T, name: 'Baptis v3', builtin: false }
const page = (id = M, jenis?: string) => ({
  params: Promise.resolve({ id }),
  searchParams: Promise.resolve({ jenis }),
})
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const valid = {
  id: T,
  kind: 'baptis',
  name: 'Baptis v3',
  title: 'Surat Baptis',
  body: 'Halo {{nama}}',
  paper: 'A4',
  signerTitle: 'Gembala',
}

beforeEach(() => {
  for (const f of Object.values(h)) if ('mockReset' in f) f.mockReset()
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.getGrants.mockResolvedValue(SEK)
  h.managedBranchId.mockResolvedValue(B)
  h.authorize.mockResolvedValue(undefined)
  h.getMember.mockResolvedValue(MEMBER)
  h.getChurchProfile.mockResolvedValue({ name: 'GKI Contoh', city: 'Bandung', logoMediaId: null })
  h.getFamily.mockResolvedValue({ spouses: [{ personId: 'p', fullName: 'Sari' }] })
  h.listFormats.mockResolvedValue([...BUILTIN_FORMATS.filter((f) => f.kind === 'baptis')])
})

describe('/admin/surat/[id]', () => {
  it('wajib masuk; tanpa izin member.read ditolak', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(CetakSurat(page(M, 'baptis'))).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.getGrants.mockResolvedValue([{ role: 'treasurer', branchId: B }])
    expect(renderToStaticMarkup(await CetakSurat(page(M, 'baptis')))).toContain('belum diizinkan')
    h.managedBranchId.mockResolvedValue(null)
    expect(renderToStaticMarkup(await CetakSurat(page(M, 'baptis')))).toContain('belum diizinkan')
    expect(h.recordAudit).not.toHaveBeenCalled()
  })

  it('jenis tak dikenal, id bukan uuid, atau jemaat tak ada → 404', async () => {
    await expect(CetakSurat(page(M, 'lain'))).rejects.toThrow('NOTFOUND')
    await expect(CetakSurat(page(M))).rejects.toThrow('NOTFOUND')
    await expect(CetakSurat(page('bukan-uuid', 'baptis'))).rejects.toThrow('NOTFOUND')
    h.getMember.mockResolvedValue(null)
    await expect(CetakSurat(page(M, 'baptis'))).rejects.toThrow('NOTFOUND')
  })

  it('jemaat anonim tidak dicetak dan tidak diaudit', async () => {
    h.getMember.mockResolvedValue({ ...MEMBER, anonymizedAt: '2026-01-01' })
    expect(renderToStaticMarkup(await CetakSurat(page(M, 'baptis')))).toContain('dianonimkan')
    expect(h.recordAudit).not.toHaveBeenCalled()
  })

  it('menampilkan surat berisi data jemaat dan mengaudit hanya id + jenis', async () => {
    const html = renderToStaticMarkup(await CetakSurat(page(M, 'baptis')))
    expect(html).toContain('Budi Santoso')
    expect(html).toContain('3 Mei 2020')
    expect(html).toContain('GKI Contoh')
    expect(html).toContain('letter-a4')
    expect(html).not.toContain('belum tercatat')
    expect(h.getFamily).not.toHaveBeenCalled()
    expect(h.listFormats).toHaveBeenCalledWith('baptis')
    expect(h.recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'letter.opened',
      targetType: 'member',
      targetId: M,
      branchId: B,
      details: { kind: 'baptis' },
    })
    expect(JSON.stringify(h.recordAudit.mock.calls)).not.toContain('Budi')
  })

  it('surat nikah memuat nama pasangan; tanggal kosong diperingatkan; logo tampil bila ada', async () => {
    h.listFormats.mockResolvedValue([BUILTIN_FORMATS.find((f) => f.id === 'bawaan-nikah-v1')])
    h.getChurchProfile.mockResolvedValue({ name: 'G', city: '', logoMediaId: 'logo-1' })
    const html = renderToStaticMarkup(await CetakSurat(page(M, 'nikah')))
    expect(html).toContain('Budi Santoso dan Sari')
    expect(html).toContain('/media/logo-1')
    h.getMember.mockResolvedValue({ ...MEMBER, sidiOn: null })
    const sidi = renderToStaticMarkup(await CetakSurat(page(M, 'sidi')))
    expect(sidi).toContain('belum tercatat di data jemaat')
    expect(sidi).toContain('Data belum terisi')
    h.getChurchProfile.mockResolvedValue(null)
    h.getFamily.mockResolvedValue({ spouses: [] })
    expect(renderToStaticMarkup(await CetakSurat(page(M, 'nikah')))).toContain('Budi Santoso dan')
  })
})

describe('/admin/surat/format', () => {
  beforeEach(() => {
    h.listFormats.mockResolvedValue([...BUILTIN_FORMATS, STORED])
  })
  it('wajib masuk; peran tanpa member.read ditolak', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(FormatSurat({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      'REDIRECT:/admin/masuk',
    )
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.getGrants.mockResolvedValue([{ role: 'treasurer', branchId: B }])
    expect(
      renderToStaticMarkup(await FormatSurat({ searchParams: Promise.resolve({}) })),
    ).toContain('belum diizinkan')
  })
  it('sekretaris hanya melihat daftar (tanpa tombol ubah); pesan galat/ok tampil', async () => {
    const html = renderToStaticMarkup(
      await FormatSurat({ searchParams: Promise.resolve({ galat: 'nama', ok: 'simpan' }) }),
    )
    expect(html).toContain('Baptis v1')
    expect(html).toContain('bawaan')
    expect(html).not.toContain('Salin')
    expect(html).toContain('sudah dipakai')
    expect(html).toContain('Format tersimpan')
  })
  it('Admin Gereja: tabel dengan salin untuk semua, ubah hanya untuk buatan gereja, lainnya pratinjau', async () => {
    h.getGrants.mockResolvedValue(ADMIN)
    const list = renderToStaticMarkup(await FormatSurat({ searchParams: Promise.resolve({}) }))
    expect(list.match(/>Salin</g)?.length).toBe(BUILTIN_FORMATS.length + 1)
    expect(list.match(/>Ubah</g)?.length).toBe(1)
    expect(list.match(/>Pratinjau</g)?.length).toBe(BUILTIN_FORMATS.length)
    expect(list).toContain(`href="/admin/surat/format/${T}"`)
    expect(list).toContain('Buatan gereja')
  })
})

describe('/admin/surat/format/[id]', () => {
  const detail = async (id: string, sp = {}) =>
    renderToStaticMarkup(
      await DetailFormat({ params: Promise.resolve({ id }), searchParams: Promise.resolve(sp) }),
    )
  beforeEach(() => {
    h.getFormat.mockImplementation(
      async (id: string) => [...BUILTIN_FORMATS, STORED].find((f) => f.id === id) ?? null,
    )
  })
  it('wajib masuk; tanpa izin ditolak; id asing → 404', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(detail(T)).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.getGrants.mockResolvedValue([{ role: 'treasurer', branchId: B }])
    expect(await detail(T)).toContain('belum diizinkan')
    h.getGrants.mockResolvedValue(ADMIN)
    await expect(detail('tidak-ada')).rejects.toThrow('NOTFOUND')
  })
  it('format bawaan: hanya pratinjau dengan data contoh, bisa disalin', async () => {
    h.getGrants.mockResolvedValue(ADMIN)
    const html = await detail('bawaan-baptis-v1', { galat: 'nama' })
    expect(html).toContain('Pratinjau: Baptis v1')
    expect(html).toContain('Budi Santoso')
    expect(html).toContain('GKI Contoh')
    expect(html).toContain('Salin format ini')
    expect(html).not.toContain('Simpan format')
    expect(html).toContain('sudah dipakai')
  })
  it('sekretaris: pratinjau saja tanpa tombol salin; tanpa profil gereja memakai contoh', async () => {
    h.getChurchProfile.mockResolvedValue(null)
    const html = await detail(T)
    expect(html).toContain('Pratinjau: Baptis v3')
    expect(html).not.toContain('Salin format ini')
    expect(html).toContain('Gereja Contoh')
  })
  it('Admin Gereja: format buatan gereja bisa diubah dengan pratinjau hidup dan dihapus', async () => {
    h.getGrants.mockResolvedValue(ADMIN)
    h.getChurchProfile.mockResolvedValue({ name: 'GKI Contoh', city: 'Bandung', logoMediaId: 'm1' })
    const html = await detail(T, { ok: 'salin' })
    expect(html).toContain('Ubah format: Baptis v3')
    expect(html).toContain('Simpan format')
    expect(html).toContain('{{nama}}')
    expect(html).toContain('Pratinjau (data contoh)')
    expect(html).toContain('/media/m1')
    expect(html).toContain('Hapus format')
    expect(html).toContain('Format disalin')
  })
})

describe('aksi format surat', () => {
  it('tanpa izin → kembali dengan galat; tanpa sesi → masuk', async () => {
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(copyFormatAction(form({ id: 'x' }))).rejects.toThrow('galat=izin')
    h.getSession.mockResolvedValue(null)
    await expect(deleteFormatAction(form({ id: T }))).rejects.toThrow('REDIRECT:/admin/masuk')
    h.authorize.mockRejectedValue(new Error('lain'))
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    await expect(saveFormatAction(form(valid))).rejects.toThrow('lain')
  })
  it('hanya Admin Gereja: izin diperiksa untuk seluruh gereja (cabang null)', async () => {
    h.getFormat.mockResolvedValue(STORED)
    h.createFormat.mockResolvedValue({ ok: true, id: T })
    await expect(copyFormatAction(form({ id: T }))).rejects.toThrow()
    expect(h.authorize).toHaveBeenCalledWith('member.write', null)
  })
  it('salin: nama bertambah bila bentrok, audit id saja', async () => {
    h.getFormat.mockResolvedValue(STORED)
    h.createFormat
      .mockResolvedValueOnce({ ok: false, reason: 'exists' })
      .mockResolvedValueOnce({ ok: true, id: 'baru' })
    await expect(copyFormatAction(form({ id: T }))).rejects.toThrow(
      'REDIRECT:/admin/surat/format/baru?ok=salin',
    )
    expect(h.createFormat.mock.calls.map((c) => c[0].name)).toEqual([
      'Baptis v3 (salinan)',
      'Baptis v3 (salinan 2)',
    ])
    expect(h.recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'letter.template_created',
      targetType: 'letter_template',
      targetId: 'baru',
    })
  })
  it('salin: format tak ada, atau semua nama bentrok', async () => {
    h.getFormat.mockResolvedValue(null)
    await expect(copyFormatAction(form({ id: 'x' }))).rejects.toThrow('galat=tidak_ada')
    await expect(copyFormatAction(form({}))).rejects.toThrow('galat=tidak_ada')
    h.getFormat.mockResolvedValue(STORED)
    h.createFormat.mockResolvedValue({ ok: false, reason: 'exists' })
    await expect(copyFormatAction(form({ id: T }))).rejects.toThrow('galat=nama')
  })
  it('simpan: validasi, nama kembar, tak ada, sukses + audit', async () => {
    await expect(saveFormatAction(form({ ...valid, body: '{{ngawur}}' }))).rejects.toThrow(
      `/admin/surat/format/${T}?galat=isian`,
    )
    await expect(saveFormatAction(form({ ...valid, id: 'bukan' }))).rejects.toThrow('galat=isian')
    h.updateFormat.mockResolvedValueOnce({ ok: false, reason: 'exists' })
    await expect(saveFormatAction(form(valid))).rejects.toThrow('galat=nama')
    h.updateFormat.mockResolvedValueOnce({ ok: false, reason: 'not_found' })
    await expect(saveFormatAction(form(valid))).rejects.toThrow('galat=tidak_ada')
    h.updateFormat.mockResolvedValueOnce({ ok: true, id: T })
    await expect(saveFormatAction(form(valid))).rejects.toThrow('ok=simpan')
    expect(h.updateFormat).toHaveBeenLastCalledWith(
      T,
      expect.objectContaining({ name: 'Baptis v3', showLogo: false, paper: 'A4' }),
    )
    expect(h.recordAudit).toHaveBeenCalledTimes(1)
  })
  it('hapus: id sah dan ada → terhapus + audit; selain itu galat', async () => {
    h.deleteFormat.mockResolvedValueOnce(true)
    await expect(deleteFormatAction(form({ id: T }))).rejects.toThrow('ok=hapus')
    expect(h.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'letter.template_deleted', targetId: T }),
    )
    h.deleteFormat.mockResolvedValueOnce(false)
    await expect(deleteFormatAction(form({ id: T }))).rejects.toThrow('galat=tidak_ada')
    await expect(deleteFormatAction(form({ id: 'x' }))).rejects.toThrow('galat=tidak_ada')
  })
})
