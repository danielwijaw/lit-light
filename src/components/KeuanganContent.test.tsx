import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getChurchProfile = vi.fn()
const getPrimaryBranchId = vi.fn()
const g = vi.hoisted(() => ({
  getVisibility: vi.fn(),
  listChannels: vi.fn(),
  listSummaries: vi.fn(),
  lastChannelChange: vi.fn(),
  getQris: vi.fn(),
}))
vi.mock('next/server', () => ({ connection: async () => {} }))
vi.mock('@/lib/data/church', () => ({ getChurchProfile: () => getChurchProfile() }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: () => getPrimaryBranchId() }))
vi.mock('@/lib/data/giving', () =>
  Object.fromEntries(Object.entries(g).map(([k, fn]) => [k, (...a: unknown[]) => fn(...a)])),
)

import { fakeQris } from '../../tests/helpers/qris'
import { KeuanganContent } from './KeuanganContent'

const render = async (viaLink = false) => renderToStaticMarkup(await KeuanganContent({ viaLink }))
const summary = {
  period: '2027-01',
  totals: {
    masuk: 5_000_000,
    keluar: 2_000_000,
    masukByCategory: [],
    keluarByCategory: [{ name: 'Listrik', total: 2_000_000 }],
  },
  stories: ['Atap diperbaiki'],
  publishedAt: '',
}

beforeEach(() => {
  for (const m of [getChurchProfile, getPrimaryBranchId, ...Object.values(g)]) m.mockReset()
  getChurchProfile.mockResolvedValue({ name: 'GKI Contoh' })
  getPrimaryBranchId.mockResolvedValue('b1')
  g.getVisibility.mockResolvedValue('publik')
  g.listChannels.mockResolvedValue([])
  g.listSummaries.mockResolvedValue([])
  g.lastChannelChange.mockResolvedValue(null)
  g.getQris.mockResolvedValue(null)
})

describe('/keuangan publik', () => {
  it('rekening, penerima, terakhir diubah, ringkasan, dan sapaan untuk tamu', async () => {
    g.listChannels.mockResolvedValue([
      { id: 'c', bank: 'BCA', number: '1234567890', holder: 'GKI Contoh', note: 'Persembahan' },
    ])
    g.listSummaries.mockResolvedValue([summary])
    g.lastChannelChange.mockResolvedValue('2027-01-15T03:00:00.000Z')
    const html = await render()
    expect(html).toContain('Tamu tidak perlu memberi. Kami senang Anda hadir.')
    expect(html).toContain('1234567890')
    expect(html).toContain('a.n. GKI Contoh')
    expect(html).toContain('Pastikan nama penerima sesuai: GKI Contoh')
    expect(html).toContain('Terakhir diubah 15 Januari 2027')
    expect(html).toContain('Januari 2027')
    expect(html).toContain('Rp 5.000.000')
    expect(html).toContain('Listrik')
    expect(html).toContain('Atap diperbaiki')
    expect(html).toContain('tidak pernah meminta persembahan lewat pesan pribadi')
  })
  it('QRIS: gambar dari teks yang disetujui + nama merchant; tanpa rekening tetap tampil', async () => {
    g.getQris.mockResolvedValue({
      payload: fakeQris(),
      merchant: 'GKI CONTOH',
      city: 'JAKARTA',
      nmid: 'ID1',
      updatedAt: '',
    })
    const html = await render()
    expect(html).toContain('data:image/gif;base64,')
    expect(html).toContain('Kode QRIS GKI CONTOH')
    expect(html).toContain('Pastikan penerima: <strong>GKI CONTOH</strong>, JAKARTA')
    expect(html).not.toContain('Persembahan dapat diberikan langsung')
    expect(html).not.toContain('Pastikan nama penerima sesuai')
  })
  it('tanpa rekening/ringkasan: pesan ramah', async () => {
    const html = await render()
    expect(html).toContain('Persembahan dapat diberikan langsung saat ibadah')
    expect(html).toContain('Ringkasan belum diterbitkan')
  })
  it('visibilitas: sembunyi → tidak ditemukan; tautan hanya lewat tautan khusus', async () => {
    g.getVisibility.mockResolvedValue('sembunyi')
    expect(await render(true)).toContain('Halaman tidak ditemukan')
    g.getVisibility.mockResolvedValue('tautan')
    expect(await render(false)).toContain('Halaman tidak ditemukan')
    expect(await render(true)).toContain('Cara memberi')
  })
  it('tanpa cabang atau profil gereja → tidak ditemukan', async () => {
    getPrimaryBranchId.mockResolvedValue(null)
    expect(await render()).toContain('Halaman tidak ditemukan')
    getPrimaryBranchId.mockResolvedValue('b1')
    getChurchProfile.mockResolvedValue(null)
    expect(await render()).toContain('Halaman tidak ditemukan')
  })
})
