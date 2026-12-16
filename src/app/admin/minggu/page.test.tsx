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
vi.mock('./actions', () => ({ saveWeekAction: vi.fn() }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import SiapkanMinggu from './page'

const content = weekContentSchema.parse(DEMO_WEEK)
const render = async (q: Record<string, string> = {}) =>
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
