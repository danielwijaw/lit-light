import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_CHURCH, DEMO_WEEK } from '@/lib/mock/fixtures'
import { weekContentSchema } from '@/lib/weeks/content'

const getSession = vi.fn()
const getGrants = vi.fn()
const getWeekRecord = vi.fn()
const loadWarta = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/church', () => ({ getChurchProfile: async () => DEMO_CHURCH }))
vi.mock('@/lib/data/roster', () => ({
  publicRoster: async () => [{ roleName: 'Singer', names: ['Budi S.'] }],
}))
vi.mock('@/lib/data/warta', () => ({ loadWarta: (...a: unknown[]) => loadWarta(...a) }))
vi.mock('@/lib/data/weeks', () => ({
  getPrimaryBranchId: async () => 'b1',
  getWeekRecord: (...a: unknown[]) => getWeekRecord(...a),
}))
vi.mock('@/lib/env', () => ({
  getEnv: () => ({ NEXT_PUBLIC_APP_URL: 'https://gereja.example/' }),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import MingguTerbit from './page'

const content = weekContentSchema.parse(DEMO_WEEK)
const render = async (q: Record<string, string> = { minggu: '2026-12-14' }) =>
  renderToStaticMarkup(await MingguTerbit({ searchParams: Promise.resolve(q) }))

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockReset().mockResolvedValue([{ role: 'church_admin', branchId: null }])
  getWeekRecord.mockReset().mockResolvedValue({
    startsOn: '2026-12-14',
    draft: content,
    published: content,
    publishedAt: 'x',
  })
  loadWarta.mockReset().mockResolvedValue({ startsOn: '2026-12-14', pages: [{}, {}] })
})

describe('/admin/minggu/terbit', () => {
  it('tiga kartu: teks WA, slide tayang, warta', async () => {
    const html = await render()
    expect(html).toContain('Minggu Ini sudah terbit')
    expect(html).toContain('Teks untuk grup WhatsApp')
    expect(html).toContain('Warta lengkap: https://gereja.example/warta/2026-12-14')
    expect(html).toContain('Budi S.')
    expect(html).toContain('Salin teks')
    expect(html).toContain('https://wa.me/?text=')
    expect(html).toContain('href="/tayang"')
    expect(html).toMatch(/\d+ slide, berganti tiap 12 detik/)
    expect(html).toContain('/warta/2026-12-14/story/1')
    expect(html).toContain('href="/warta/2026-12-14"')
  })
  it('tanpa halaman warta → tanpa gambar story; tanggal non-Senin → minggu berjalan', async () => {
    loadWarta.mockResolvedValue(null)
    expect(await render({ minggu: '2026-12-15' })).not.toContain('/story/1')
  })
  it('tanpa sesi, tanpa izin, atau belum terbit → dialihkan', async () => {
    getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    await expect(render()).rejects.toThrow('REDIRECT:/admin/minggu')
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    getWeekRecord.mockResolvedValue({ startsOn: '2026-12-14', draft: content, published: null })
    await expect(render()).rejects.toThrow('galat=belum')
  })
})
