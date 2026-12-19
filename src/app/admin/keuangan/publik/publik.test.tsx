import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const updateTag = vi.fn()
const g = vi.hoisted(() => ({
  createProposal: vi.fn(),
  decideProposal: vi.fn(),
  publishSummary: vi.fn(),
  setVisibility: vi.fn(),
  unpublishSummary: vi.fn(),
  getVisibility: vi.fn(),
  listChannels: vi.fn(),
  listPending: vi.fn(),
  listSummaries: vi.fn(),
  proposeQris: vi.fn(),
  decideQris: vi.fn(),
  getQris: vi.fn(),
  listPendingQris: vi.fn(),
}))
const f = vi.hoisted(() => ({
  isClosed: vi.fn(),
  listCategories: vi.fn(),
  listTransactions: vi.fn(),
  listClosedMonths: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
const uploadImage = vi.fn()
vi.mock('@/lib/media/upload', async (orig) => ({
  ...(await orig<typeof import('@/lib/media/upload')>()),
  uploadImage: (...a: unknown[]) => uploadImage(...a),
}))
const notifyStaff = vi.fn()
vi.mock('@/lib/notifications/notify', () => ({
  notifyStaff: (...a: unknown[]) => notifyStaff(...a),
}))
vi.mock('next/cache', () => ({ updateTag: (t: string) => updateTag(t) }))
vi.mock('@/lib/data/giving', () =>
  Object.fromEntries(Object.entries(g).map(([k, fn]) => [k, (...a: unknown[]) => fn(...a)])),
)
vi.mock('@/lib/data/finance', () =>
  Object.fromEntries(Object.entries(f).map(([k, fn]) => [k, (...a: unknown[]) => fn(...a)])),
)
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { fakeQris } from '../../../../../tests/helpers/qris'
import { ForbiddenError } from '@/lib/auth/authorize'
import {
  decideChannelAction,
  decideQrisAction,
  proposeChannelAction,
  proposeQrisAction,
  publishSummaryAction,
  setVisibilityAction,
  unpublishSummaryAction,
} from './actions'
import PublikKeuangan from './page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(o)) fd.set(k, v)
  return fd
}
const ch = { bank: 'BCA', number: '123 456 789', holder: 'Gereja', note: '' }

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    updateTag,
    uploadImage,
    ...Object.values(g),
    ...Object.values(f),
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'church_admin', branchId: 'b1' }])
  authorize.mockResolvedValue({})
  g.createProposal.mockResolvedValue('ok')
  g.decideProposal.mockResolvedValue('ok')
  g.unpublishSummary.mockResolvedValue(true)
  g.getVisibility.mockResolvedValue('publik')
  g.listChannels.mockResolvedValue([])
  g.listPending.mockResolvedValue([])
  g.listSummaries.mockResolvedValue([])
  g.proposeQris.mockResolvedValue('ok')
  g.decideQris.mockResolvedValue('ok')
  g.getQris.mockResolvedValue(null)
  g.listPendingQris.mockResolvedValue([])
  f.isClosed.mockResolvedValue(true)
  f.listCategories.mockResolvedValue([
    { id: 'a', name: 'Persembahan', kind: 'masuk', active: true },
    { id: 'b', name: 'Listrik', kind: 'keluar', active: true },
  ])
  f.listTransactions.mockResolvedValue([
    { id: 't1', categoryId: 'a', occurredOn: '2027-01-05', amount: 500, note: 'nama rahasia' },
    { id: 't2', categoryId: 'b', occurredOn: '2027-01-06', amount: 200, note: '' },
  ])
  f.listClosedMonths.mockResolvedValue(['2027-01'])
})

describe('aksi halaman publik', () => {
  it('visibilitas: izin giving.edit, audit, invalidasi cache', async () => {
    await expect(setVisibilityAction(form({ visibility: 'tautan' }))).rejects.toThrow('ok=tampil')
    expect(authorize).toHaveBeenCalledWith('giving.edit', 'b1')
    expect(g.setVisibility).toHaveBeenCalledWith('b1', 'tautan')
    expect(updateTag).toHaveBeenCalledWith('giving')
    await expect(setVisibilityAction(form({ visibility: 'x' }))).rejects.toThrow('galat=isian')
  })
  it('terbit: total saja (tanpa keterangan), hanya bulan tertutup, izin finance.publish', async () => {
    await expect(
      publishSummaryAction(form({ bulan: '2027-01', stories: 'Listrik lunas\nAtap diperbaiki' })),
    ).rejects.toThrow('ok=terbit')
    expect(authorize).toHaveBeenCalledWith('finance.publish', 'b1')
    const [, , totals, stories] = g.publishSummary.mock.calls[0]
    expect(totals).toEqual({
      masuk: 500,
      keluar: 200,
      masukByCategory: [{ name: 'Persembahan', total: 500 }],
      keluarByCategory: [{ name: 'Listrik', total: 200 }],
    })
    expect(stories).toEqual(['Listrik lunas', 'Atap diperbaiki'])
    expect(JSON.stringify(g.publishSummary.mock.calls[0])).not.toContain('rahasia')
    expect(recordAudit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'finance.summary_published',
        details: { month: '2027-01', stories: 2, photo: false },
      }),
    )
    f.isClosed.mockResolvedValue(false)
    await expect(publishSummaryAction(form({ bulan: '2027-01', stories: '' }))).rejects.toThrow(
      'galat=belumtutup',
    )
    await expect(publishSummaryAction(form({ bulan: 'x' }))).rejects.toThrow('galat=isian')
  })
  describe('foto ringkasan', () => {
    const OLD = { mediaId: ID, width: 800, height: 600, alt: 'Atap lama' }
    const NEW_ID = '22222222-2222-4222-8222-222222222222'
    const withFile = (o: Record<string, string> = {}) => {
      const fd = form({ bulan: '2027-01', stories: '', photoAlt: ' Atap baru ', ...o })
      fd.set('photoFile', new File(['x'], 'foto.png'))
      return fd
    }
    const photoArg = () => g.publishSummary.mock.calls.at(-1)![5]
    it('berkas baru: diunggah, deskripsi dipangkas, menggantikan foto lama, audit photo=true', async () => {
      g.listSummaries.mockResolvedValue([{ period: '2027-01', photo: OLD }])
      uploadImage.mockResolvedValue({ ok: true, id: NEW_ID, width: 10, height: 20 })
      await expect(publishSummaryAction(withFile())).rejects.toThrow('ok=terbit')
      expect(uploadImage).toHaveBeenCalledWith(expect.any(File), 'photo', 'u1')
      expect(photoArg()).toEqual({ mediaId: NEW_ID, width: 10, height: 20, alt: 'Atap baru' })
      expect(recordAudit).toHaveBeenLastCalledWith(
        expect.objectContaining({ details: { month: '2027-01', stories: 0, photo: true } }),
      )
    })
    it('tanpa berkas: foto bulan itu dipertahankan; bulan lain tak berpengaruh; "buang" melepas', async () => {
      g.listSummaries.mockResolvedValue([
        { period: '2026-12', photo: { ...OLD, alt: 'Desember' } },
        { period: '2027-01', photo: OLD },
      ])
      await expect(publishSummaryAction(form({ bulan: '2027-01', stories: '' }))).rejects.toThrow(
        'ok=terbit',
      )
      expect(photoArg()).toEqual(OLD)
      await expect(publishSummaryAction(form({ bulan: '2026-11', stories: '' }))).rejects.toThrow(
        'ok=terbit',
      )
      expect(photoArg()).toBeNull()
      await expect(
        publishSummaryAction(form({ bulan: '2027-01', stories: '', photoRemove: 'on' })),
      ).rejects.toThrow('ok=terbit')
      expect(photoArg()).toBeNull()
      expect(uploadImage).not.toHaveBeenCalled()
    })
    it('berkas tanpa deskripsi → galat, belum menerbitkan apa pun dan tidak mengunggah', async () => {
      await expect(publishSummaryAction(withFile({ photoAlt: '  ' }))).rejects.toThrow(
        'galat=fotoalt',
      )
      expect(g.publishSummary).not.toHaveBeenCalled()
      expect(uploadImage).not.toHaveBeenCalled()
    })
    it('foto ditolak → ringkasan tetap terbit dengan foto lama, galat foto', async () => {
      g.listSummaries.mockResolvedValue([{ period: '2027-01', photo: OLD }])
      uploadImage.mockResolvedValue({ ok: false, error: 'format' })
      await expect(publishSummaryAction(withFile())).rejects.toThrow('galat=foto-format')
      expect(photoArg()).toEqual(OLD)
    })
  })
  it('tarik kembali', async () => {
    await expect(unpublishSummaryAction(form({ bulan: '2027-01' }))).rejects.toThrow(
      'REDIRECT:/admin/keuangan/publik',
    )
    expect(recordAudit).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'finance.summary_unpublished' }),
    )
    await expect(unpublishSummaryAction(form({ bulan: 'x' }))).rejects.toThrow('galat=isian')
    g.unpublishSummary.mockResolvedValue(false)
    await expect(unpublishSummaryAction(form({ bulan: '2027-01' }))).rejects.toThrow('galat=isian')
  })
  it('usulan rekening: validasi, audit tanpa nomor/nama', async () => {
    await expect(proposeChannelAction(form({ aksi: 'add', ...ch }))).rejects.toThrow('ok=ajukan')
    expect(g.createProposal).toHaveBeenCalledWith(
      'b1',
      { action: 'add', channelId: null, input: { ...ch, number: '123456789' } },
      'u1',
    )
    const e = recordAudit.mock.calls[0][0]
    expect(e).toMatchObject({ action: 'giving.channel_proposed', details: { change: 'add' } })
    expect(JSON.stringify(e)).not.toContain('123456789')
    // admin kedua diberi tahu; pengaju sendiri dikecualikan; tanpa nomor rekening
    expect(notifyStaff).toHaveBeenCalledWith({
      kind: 'usulan_rekening',
      branchId: 'b1',
      exceptUserId: 'u1',
    })
    expect(JSON.stringify(notifyStaff.mock.calls)).not.toContain('123456789')
    await expect(proposeChannelAction(form({ aksi: 'replace', id: ID, ...ch }))).rejects.toThrow(
      'ok=ajukan',
    )
    await expect(proposeChannelAction(form({ aksi: 'remove', id: ID }))).rejects.toThrow(
      'ok=ajukan',
    )
    await expect(proposeChannelAction(form({ aksi: 'remove' }))).rejects.toThrow('galat=isian')
    await expect(proposeChannelAction(form({ aksi: 'add', ...ch, number: 'abc' }))).rejects.toThrow(
      'galat=isian',
    )
    await expect(proposeChannelAction(form({ aksi: 'ganti' }))).rejects.toThrow('galat=isian')
    g.createProposal.mockResolvedValue('not_found')
    await expect(proposeChannelAction(form({ aksi: 'remove', id: ID }))).rejects.toThrow(
      'galat=isian',
    )
  })
  it('persetujuan: giving.approve; pengaju sendiri ditolak; audit sah', async () => {
    await expect(decideChannelAction(form({ id: ID, keputusan: 'setuju' }))).rejects.toThrow(
      'ok=setuju',
    )
    expect(authorize).toHaveBeenCalledWith('giving.approve', 'b1')
    expect(g.decideProposal).toHaveBeenCalledWith('b1', ID, 'setuju', 'u1')
    await expect(decideChannelAction(form({ id: ID, keputusan: 'tolak' }))).rejects.toThrow(
      'ok=tolak',
    )
    for (const [e] of recordAudit.mock.calls)
      expect((e as { action: string }).action).toMatch(/^[a-z]+(\.[a-z_]+)+$/)
    g.decideProposal.mockResolvedValue('self')
    await expect(decideChannelAction(form({ id: ID, keputusan: 'setuju' }))).rejects.toThrow(
      'galat=sendiri',
    )
    g.decideProposal.mockResolvedValue('not_found')
    await expect(decideChannelAction(form({ id: ID, keputusan: 'setuju' }))).rejects.toThrow(
      'galat=isian',
    )
    await expect(decideChannelAction(form({ id: 'x', keputusan: 'setuju' }))).rejects.toThrow(
      'galat=isian',
    )
  })
  it('gerbang: tanpa sesi/cabang/izin; galat lain diteruskan', async () => {
    const run = () => setVisibilityAction(form({ visibility: 'publik' }))
    getSession.mockResolvedValue(null)
    await expect(run()).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([])
    await expect(run()).rejects.toThrow('galat=izin')
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: 'b1' }])
    authorize.mockRejectedValue(new ForbiddenError('giving.edit'))
    await expect(run()).rejects.toThrow('galat=izin')
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(run()).rejects.toThrow('DB mati')
  })
})

describe('aksi QRIS', () => {
  it('mengajukan dari teks QRIS yang sah; audit tanpa isi QR', async () => {
    const payload = fakeQris()
    await expect(proposeQrisAction(form({ payload }))).rejects.toThrow('ok=ajukan')
    expect(authorize).toHaveBeenCalledWith('giving.edit', 'b1')
    expect(g.proposeQris).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ merchant: 'GKI CONTOH', nmid: 'ID1234567890123' }),
      'u1',
    )
    const e = recordAudit.mock.calls[0][0]
    expect(e).toMatchObject({ action: 'giving.qris_proposed', details: { change: 'set' } })
    expect(JSON.stringify(e)).not.toContain('GKI')
    expect(notifyStaff).toHaveBeenCalledWith({
      kind: 'usulan_qris',
      branchId: 'b1',
      exceptUserId: 'u1',
    })
  })
  it('menolak teks rusak dengan alasan; hapus; tak ada QRIS', async () => {
    await expect(proposeQrisAction(form({ payload: 'ngawur' }))).rejects.toThrow(
      'galat=qris_format',
    )
    await expect(
      proposeQrisAction(form({ payload: fakeQris().replace('CONTOH', 'CONTOK') })),
    ).rejects.toThrow('galat=qris_crc')
    await expect(proposeQrisAction(form({ aksi: 'remove' }))).rejects.toThrow('ok=ajukan')
    expect(g.proposeQris).toHaveBeenLastCalledWith('b1', null, 'u1')
    g.proposeQris.mockResolvedValue('no_qris')
    await expect(proposeQrisAction(form({ aksi: 'remove' }))).rejects.toThrow('galat=isian')
  })
  it('persetujuan: giving.approve; pengaju sendiri ditolak', async () => {
    await expect(decideQrisAction(form({ id: ID, keputusan: 'setuju' }))).rejects.toThrow(
      'ok=setuju',
    )
    expect(authorize).toHaveBeenCalledWith('giving.approve', 'b1')
    expect(updateTag).toHaveBeenCalledWith('giving')
    await expect(decideQrisAction(form({ id: ID, keputusan: 'tolak' }))).rejects.toThrow('ok=tolak')
    for (const [e] of recordAudit.mock.calls)
      expect((e as { action: string }).action).toMatch(/^[a-z]+(\.[a-z_]+)+$/)
    g.decideQris.mockResolvedValue('self')
    await expect(decideQrisAction(form({ id: ID, keputusan: 'setuju' }))).rejects.toThrow(
      'galat=sendiri',
    )
    g.decideQris.mockResolvedValue('not_found')
    await expect(decideQrisAction(form({ id: ID, keputusan: 'setuju' }))).rejects.toThrow(
      'galat=isian',
    )
    await expect(decideQrisAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
  })
})

describe('halaman admin publik', () => {
  const render = async (q = {}) =>
    renderToStaticMarkup(await PublikKeuangan({ searchParams: Promise.resolve(q) }))
  const pend = {
    id: ID,
    action: 'replace',
    channelId: 'c1',
    bank: 'BNI',
    number: '777777',
    holder: 'Gereja',
    note: '',
    proposedBy: 'orang-lain',
    proposedAt: '2027-01-01T00:00:00Z',
    current: { bank: 'BCA', number: '111111', holder: 'Gereja', note: '' },
  }
  it('admin: antrean persetujuan dengan rekening lama vs usulan, tampilan, rekening, terbit', async () => {
    g.listPending.mockResolvedValue([
      pend,
      { ...pend, id: 'p2', action: 'remove', proposedBy: 'u1' },
    ])
    g.listChannels.mockResolvedValue([
      { id: 'c1', bank: 'BCA', number: '111111', holder: 'Gereja', note: 'Utama', updatedAt: '' },
    ])
    g.listSummaries.mockResolvedValue([
      { period: '2027-01', totals: {}, stories: [], publishedAt: '' },
    ])
    const html = await render({ ok: 'ajukan', galat: 'sendiri' })
    expect(html).toContain('Sekarang: BCA 111111')
    expect(html).toContain('Usulan: BNI 777777')
    expect(html).toContain('Setujui')
    expect(html).toContain('Anda yang mengajukan')
    expect(html).toContain('Usulan terkirim')
    expect(html).toContain('harus disetujui admin lain')
    expect(html).toContain('Tampilan halaman')
    expect(html).toContain('Usulkan ganti')
    expect(html).toContain('sudah terbit, akan diganti')
    expect(html).toContain('name="photoFile"')
    expect(html).toContain('name="photoAlt"')
    expect(html).toContain('Buang foto bulan ini')
    expect(html).toContain('jangan tampilkan wajah')
    expect(html).toContain('Tarik kembali')
  })
  it('QRIS: penyetuju melihat merchant & NMID usulan vs terpasang; pengaju tak melihat tombol', async () => {
    g.getQris.mockResolvedValue({
      payload: 'p',
      merchant: 'GEREJA LAMA',
      city: 'BOGOR',
      nmid: 'ID111',
      updatedAt: '',
    })
    g.listPendingQris.mockResolvedValue([
      {
        id: ID,
        action: 'set',
        qris: { payload: 'p', merchant: 'GEREJA BARU', city: 'JAKARTA', nmid: 'ID999' },
        proposedBy: 'lain',
        proposedAt: '',
      },
      { id: 'q2', action: 'remove', qris: null, proposedBy: 'u1', proposedAt: '' },
    ])
    const html = await render({ galat: 'qris_dinamis' })
    expect(html).toContain('Sekarang: GEREJA LAMA')
    expect(html).toContain('GEREJA BARU')
    expect(html).toContain('NMID ID999')
    expect(html).toContain('Hapus QRIS')
    expect(html).toContain('Anda yang mengajukan')
    expect(html).toContain('Terpasang: GEREJA LAMA, BOGOR')
    expect(html).toContain('Usulkan hapus QRIS')
    expect(html).toContain('QRIS statis tanpa nominal')
  })
  it('QRIS belum ada → petunjuk pindai', async () => {
    expect(await render()).toContain('Belum ada QRIS')
  })
  it('bendahara: tanpa antrean persetujuan; hanya terbit + usulan; tanpa bulan tertutup → petunjuk', async () => {
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    g.listPending.mockResolvedValue([pend])
    f.listClosedMonths.mockResolvedValue([])
    for (const [k, t] of [
      ['fotoalt', 'butuh deskripsi'],
      ['foto-format', 'SVG tidak diterima'],
      ['foto-ukuran', 'maksimal 5 MB'],
      ['foto-penyimpanan', 'belum disiapkan'],
    ])
      expect(await render({ galat: k })).toContain(t)
    const html = await render({ galat: 'aneh' })
    expect(html).not.toContain('Setujui')
    expect(html).toContain('Belum ada rekening')
    expect(html).toContain('Belum ada bulan yang ditutup')
    expect(html).toContain('Terjadi kesalahan')
  })
  it('sekretaris tak boleh; tanpa sesi → masuk; tanpa cabang', async () => {
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await render()).toContain('belum diizinkan')
    getGrants.mockResolvedValue([])
    expect(await render()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})
