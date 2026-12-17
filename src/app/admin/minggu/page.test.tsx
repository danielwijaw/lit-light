import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_CHURCH, DEMO_WEEK } from '@/lib/mock/fixtures'
import { weekContentSchema } from '@/lib/weeks/content'

const getSession = vi.fn()
const getGrants = vi.fn()
const getWeekRecord = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/church', () => ({ getChurchProfile: async () => DEMO_CHURCH }))
vi.mock('@/lib/data/weeks', () => ({
  getPrimaryBranchId: async () => 'b1',
  getWeekRecord: (...a: unknown[]) => getWeekRecord(...a),
}))
vi.mock('@/lib/data/pages', () => ({
  listMenu: async () => [{ slug: 'tentang-kami', title: 'Tentang Kami' }],
}))
vi.mock('./actions', () => ({ saveWeekAction: vi.fn(), wizardAction: vi.fn() }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import SiapkanMinggu from './page'

const content = weekContentSchema.parse(DEMO_WEEK)
const render = async (q: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await SiapkanMinggu({ searchParams: Promise.resolve({ mode: 'lengkap', ...q }) }),
  )
const wizard = async (q: Record<string, string> = {}) =>
  renderToStaticMarkup(await SiapkanMinggu({ searchParams: Promise.resolve(q) }))

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockReset().mockResolvedValue([{ role: 'church_admin', branchId: null }])
  getWeekRecord.mockReset().mockResolvedValue(null)
})

describe('/admin/minggu', () => {
  it('tanpa sesi → halaman masuk', async () => {
    getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
  })

  it('tanpa izin → pesan, tanpa formulir', async () => {
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    const html = await render()
    expect(html).toContain('belum diizinkan')
    expect(html).not.toContain('<form')
  })

  it('tanpa cabang sama sekali → pesan izin', async () => {
    getGrants.mockResolvedValue([])
    expect(await render()).toContain('belum diizinkan')
  })

  it('minggu baru terisi dari jadwal rutin; tanpa teks WA; tombol Terbitkan untuk yang berhak', async () => {
    const html = await render({ minggu: '2026-12-14' })
    expect(html).toContain('Minggu, 20 Desember 2026')
    expect(html).toContain('value="Ibadah Raya I"')
    expect(html).toContain('Terbitkan')
    expect(html).not.toContain('Teks WhatsApp')
  })

  it('tanggal bukan Senin diabaikan (memakai minggu berjalan)', async () => {
    const html = await render({ minggu: '2026-12-15' })
    expect(html).not.toContain('Minggu, 21 Desember 2026')
  })

  it('pengkhotbah tanpa week.publish tidak melihat tombol Terbitkan', async () => {
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    const html = await render()
    expect(html).toContain('Simpan draf')
    expect(html).not.toContain('Terbitkan')
  })

  it('minggu lalu menjadi kerangka; pesan penjelasan tampil', async () => {
    getWeekRecord.mockImplementation(async (_b: string, start: string) =>
      start === '2026-12-07'
        ? { startsOn: start, draft: content, published: content, publishedAt: 'x' }
        : null,
    )
    const html = await render({ minggu: '2026-12-14' })
    expect(html).toContain('diambil dari minggu lalu')
    expect(html).toContain('Pdt. Contoh Satu')
    expect(html).not.toContain('Terang yang tidak padam')
  })

  it('sudah terbit → teks WA, tautan Buka WhatsApp, mode tayang; status & galat', async () => {
    getWeekRecord.mockResolvedValue({
      startsOn: '2026-12-14',
      draft: content,
      published: content,
      publishedAt: 'x',
    })
    const html = await render({ minggu: '2026-12-14', ok: 'terbit' })
    expect(html).toContain('Teks WhatsApp')
    expect(html).toContain('https://wa.me/?text=')
    expect(html).toContain('href="/tayang"')
    expect(html).toContain('Sudah terbit')
    expect(html).toContain('Terang yang tidak padam')
    expect(await render({ ok: 'draf' })).toContain('Draf tersimpan')
    expect(await render({ galat: 'isian' })).toContain('jam harus HH:MM')
    expect(await render({ galat: 'aneh' })).toContain('Terjadi kesalahan')
  })
})

describe('/admin/minggu (wizard)', () => {
  it('langkah 1 bawaan: nama ibadah dari jadwal rutin, saran nama minggu, tautan mode lengkap', async () => {
    const html = await wizard({ minggu: '2026-12-14' })
    expect(html).toContain('Langkah 1 dari 5')
    expect(html).toContain('aria-current="step"')
    expect(html).toContain('value="Minggu Adven IV"')
    expect(html).toContain('Saran otomatis')
    expect(html).toContain('value="Ibadah Raya I"')
    expect(html).toContain('mode=lengkap')
    expect(html).not.toContain('Kembali</button>')
  })
  it('nama minggu yang sudah diisi tidak digantikan saran', async () => {
    getWeekRecord.mockResolvedValue({
      startsOn: '2026-12-14',
      draft: { ...content, liturgicalName: 'Khusus' },
      published: null,
      publishedAt: null,
    })
    const html = await wizard({ minggu: '2026-12-14', langkah: '1' })
    expect(html).toContain('value="Khusus"')
    expect(html).not.toContain('Saran otomatis')
  })
  it('langkah 2, 3, 4 menampilkan isian yang tepat', async () => {
    getWeekRecord.mockResolvedValue({
      startsOn: '2026-12-14',
      draft: content,
      published: null,
      publishedAt: null,
    })
    const two = await wizard({ minggu: '2026-12-14', langkah: '2' })
    expect(two).toContain('name="s0_theme"')
    expect(two).toContain('name="s1_preacher"')
    expect(two).toContain('Kembali')
    const three = await wizard({ minggu: '2026-12-14', langkah: '3' })
    expect(three).toContain('name="s0_songs"')
    expect(three).toContain('name="s1_live"')
    const four = await wizard({ minggu: '2026-12-14', langkah: '4' })
    expect(four).toContain('name="a4_text"')
    expect(four).toContain('Lanjut ke pratinjau')
    expect(four).toContain('Sukacita')
  })
  it('pratinjau: tampilan HP (inert) dengan isi draf dan tombol terbit', async () => {
    getWeekRecord.mockResolvedValue({
      startsOn: '2026-12-14',
      draft: content,
      published: null,
      publishedAt: null,
    })
    const html = await wizard({ minggu: '2026-12-14', langkah: '5' })
    expect(html).toContain('aria-label="Pratinjau HP"')
    expect(html).toContain('inert')
    expect(html).toContain('Terang yang tidak padam')
    expect(html).toContain('Tentang Kami')
    expect(html).toContain('Belum terlihat oleh jemaat')
    expect(html).toContain('>Terbitkan<')
    expect(html).not.toContain('Simpan dan keluar')
  })
  it('pratinjau: sudah terbit → "Terbitkan perubahan"; tanpa week.publish → catatan', async () => {
    getWeekRecord.mockResolvedValue({
      startsOn: '2026-12-14',
      draft: content,
      published: content,
      publishedAt: 'x',
    })
    expect(await wizard({ minggu: '2026-12-14', langkah: '5', ok: 'terbit' })).toContain(
      'Terbitkan perubahan',
    )
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    expect(await wizard({ minggu: '2026-12-14', langkah: '5' })).toContain(
      'penerbitan oleh Admin Gereja atau Sekretaris',
    )
  })
  it('langkah di luar rentang → langkah 1; galat belum tampil', async () => {
    const html = await wizard({ langkah: '99', galat: 'belum' })
    expect(html).toContain('Langkah 1 dari 5')
    expect(html).toContain('Mulai dari langkah 1')
  })
  it('mode lengkap menampilkan tautan kembali', async () => {
    expect(await render()).toContain('Kembali ke langkah demi langkah')
  })
})
