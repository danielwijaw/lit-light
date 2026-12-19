import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const createRequest = vi.fn()
const getType = vi.fn()
const listTypes = vi.fn()
const getStatusByToken = vi.fn()
const getPrimaryBranchId = vi.fn()
vi.mock('@/lib/data/services', () => ({
  createRequest: (...a: unknown[]) => createRequest(...a),
  getType: (...a: unknown[]) => getType(...a),
  listTypes: (...a: unknown[]) => listTypes(...a),
  getStatusByToken: (...a: unknown[]) => getStatusByToken(...a),
}))
const notifyStaff = vi.fn()
vi.mock('@/lib/notifications/notify', () => ({
  notifyStaff: (...a: unknown[]) => notifyStaff(...a),
}))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: () => getPrimaryBranchId() }))
vi.mock('next/server', () => ({ connection: vi.fn(async () => {}) }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
  notFound: () => {
    throw new Error('NOTFOUND')
  },
}))

import { Ajukan, StatusPengajuan } from '@/components/AjukanContent'
import { newToken } from '@/lib/devices/token'
import { submitRequestAction } from './actions'
import AjukanPage from './page'
import AjukanLamaPage from './[id]/page'
import StatusPage from './status/[token]/page'

const ID = '11111111-1111-4111-8111-111111111111'
const type = {
  id: ID,
  name: 'Baptis Anak',
  description: 'Baptisan anak',
  leadDays: 30,
  checklist: ['Akta kelahiran'],
  questions: ['Nama anak'],
  active: true,
}
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const ok = { typeId: ID, applicantName: 'Budi', wa: '081234567890', a0: 'Eka', consent: 'on' }

beforeEach(() => {
  for (const m of [createRequest, getType, listTypes, getStatusByToken, getPrimaryBranchId])
    m.mockReset()
  getPrimaryBranchId.mockResolvedValue('b1')
  getType.mockResolvedValue(type)
  listTypes.mockResolvedValue([type])
  createRequest.mockResolvedValue({ status: 'ok', token: 'tok123' })
  notifyStaff.mockReset()
})

describe('submitRequestAction', () => {
  it('simpan lalu alihkan ke halaman status; URL tanpa data pribadi', async () => {
    await expect(submitRequestAction(form(ok))).rejects.toThrow(
      'REDIRECT:/ajukan/status/tok123?baru=1',
    )
    expect(createRequest).toHaveBeenCalledWith(
      'b1',
      ID,
      expect.objectContaining({ applicantName: 'Budi', answers: [{ q: 'Nama anak', a: 'Eka' }] }),
    )
    // pengurus diberi tahu hanya jenisnya; tak ada isi pengajuan yang ikut
    expect(notifyStaff).toHaveBeenCalledWith({ kind: 'pengajuan', branchId: 'b1' })
    expect(JSON.stringify(notifyStaff.mock.calls)).not.toContain('Budi')
  })
  it('honeypot, id rusak, tanpa cabang, jenis hilang/nonaktif, isian tak sah, ramai, tak ditemukan', async () => {
    await expect(submitRequestAction(form({ ...ok, website: 'x' }))).rejects.toThrow(
      'REDIRECT:/ajukan',
    )
    await expect(submitRequestAction(form({ ...ok, typeId: 'x' }))).rejects.toThrow(
      'REDIRECT:/ajukan',
    )
    expect(createRequest).not.toHaveBeenCalled()
    getPrimaryBranchId.mockResolvedValue(null)
    await expect(submitRequestAction(form(ok))).rejects.toThrow('&galat=layanan')
    getPrimaryBranchId.mockResolvedValue('b1')
    getType.mockResolvedValue(null)
    await expect(submitRequestAction(form(ok))).rejects.toThrow('REDIRECT:/ajukan')
    getType.mockResolvedValue({ ...type, active: false })
    await expect(submitRequestAction(form(ok))).rejects.toThrow('REDIRECT:/ajukan')
    getType.mockResolvedValue(type)
    await expect(submitRequestAction(form({ ...ok, consent: '' }))).rejects.toThrow('&galat=isian')
    createRequest.mockResolvedValue({ status: 'throttled' })
    await expect(submitRequestAction(form(ok))).rejects.toThrow('&galat=ramai')
    createRequest.mockResolvedValue({ status: 'not_found' })
    await expect(submitRequestAction(form(ok))).rejects.toThrow('REDIRECT:/ajukan')
  })
})

describe('jenis anak (D-73)', () => {
  const kid = { ...type, kind: 'anak', questions: ['Nama ayah dan ibu'] }
  it('formulir menampilkan nama + tanggal lahir anak; data anak ikut disimpan', async () => {
    getType.mockResolvedValue(kid)
    listTypes.mockResolvedValue([kid])
    const html = renderToStaticMarkup(await Ajukan({ jenis: ID }))
    expect(html).toContain('name="childName"')
    expect(html).toContain('name="childBornOn"')
    expect(renderToStaticMarkup(await Ajukan({ jenis: ID }))).toContain('Nama ayah dan ibu')

    await expect(
      submitRequestAction(form({ ...ok, childName: 'Eka Putra', childBornOn: '2024-03-09' })),
    ).rejects.toThrow('REDIRECT:/ajukan/status/tok123')
    expect(createRequest).toHaveBeenCalledWith(
      'b1',
      ID,
      expect.objectContaining({ child: { name: 'Eka Putra', bornOn: '2024-03-09' } }),
    )
    // tanpa data anak → ditolak
    createRequest.mockClear()
    await expect(submitRequestAction(form(ok))).rejects.toThrow('&galat=isian')
    expect(createRequest).not.toHaveBeenCalled()
  })
  it('jenis lain tidak menampilkan isian anak', async () => {
    expect(renderToStaticMarkup(await Ajukan({ jenis: ID }))).not.toContain('childName')
  })
})

describe('halaman publik', () => {
  it('daftar: jenis aktif; kosong → pesan; tanpa cabang', async () => {
    const html = renderToStaticMarkup(await Ajukan({}))
    expect(html).toContain('Baptis Anak')
    expect(html).toContain(`/ajukan?jenis=${ID}`)
    expect(html).toContain('30 hari')
    listTypes.mockResolvedValue([])
    expect(renderToStaticMarkup(await Ajukan({}))).toContain('Belum ada layanan')
    getPrimaryBranchId.mockResolvedValue(null)
    expect(renderToStaticMarkup(await Ajukan({}))).toContain('Belum ada layanan')
  })
  it('formulir: syarat, pertanyaan, honeypot, persetujuan; galat; jenis tak ada', async () => {
    const html = renderToStaticMarkup(await Ajukan({ jenis: ID, galat: 'isian' }))
    expect(html).toContain('Akta kelahiran')
    expect(html).toContain('Nama anak')
    expect(html).toContain('name="website"')
    expect(html).toContain('name="consent"')
    expect(html).toContain('role="alert"')
    expect(renderToStaticMarkup(await Ajukan({ jenis: ID, galat: 'aneh' }))).toContain(
      'Terjadi kesalahan',
    )
    const other = { ...type, id: '22222222-2222-4222-8222-222222222222', name: 'Nikah' }
    listTypes.mockResolvedValue([type, other])
    const pick = renderToStaticMarkup(await Ajukan({ jenis: other.id }))
    expect(pick).toContain(`name="typeId" value="${other.id}"`)
    expect(pick).toContain('aria-current="page"')
    expect(renderToStaticMarkup(await Ajukan({ jenis: 'tidak-ada' }))).toContain(
      `name="typeId" value="${ID}"`,
    )
  })
  it('status: tanpa data pribadi; jadwal tampil; token rusak/tak dikenal', async () => {
    const token = newToken()
    getStatusByToken.mockResolvedValue({
      typeName: 'Baptis Anak',
      status: 'dijadwalkan',
      scheduledOn: '2027-01-10',
      createdAt: '2026-12-17T00:00:00Z',
    })
    const html = renderToStaticMarkup(await StatusPengajuan({ token, baru: true }))
    expect(html).toContain('Dijadwalkan')
    expect(html).toContain('10 Januari 2027')
    expect(html).toContain('sudah kami terima')
    expect(html).toContain('Kembali ke beranda')
    const lama = renderToStaticMarkup(await StatusPengajuan({ token, baru: false }))
    expect(lama).not.toContain('sudah kami terima')
    expect(lama).toContain('Status pengajuan')
    expect(renderToStaticMarkup(await StatusPengajuan({ token: 'rusak', baru: false }))).toContain(
      'tidak ditemukan',
    )
    getStatusByToken.mockResolvedValue(null)
    expect(renderToStaticMarkup(await StatusPengajuan({ token, baru: false }))).toContain(
      'tidak ditemukan',
    )
  })
  it('rute: bungkus Suspense; id rusak → 404', async () => {
    expect(renderToStaticMarkup(AjukanPage({ searchParams: Promise.resolve({}) }))).toContain(
      'Memuat',
    )
    const lama = (id: string) => AjukanLamaPage({ params: Promise.resolve({ id }) }).props
    expect(renderToStaticMarkup(lama(ID).fallback)).toContain('Memuat')
    const Resolved = lama(ID).children.type
    await expect(Resolved({ params: Promise.resolve({ id: ID }) })).rejects.toThrow(
      `REDIRECT:/ajukan?jenis=${ID}`,
    )
    await expect(Resolved({ params: Promise.resolve({ id: 'x' }) })).rejects.toThrow('NOTFOUND')
    expect(
      renderToStaticMarkup(
        StatusPage({ params: Promise.resolve({ token: 'a' }), searchParams: Promise.resolve({}) }),
      ),
    ).toContain('Memuat')
  })
})
