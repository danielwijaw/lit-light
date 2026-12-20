import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('next/server', () => ({ connection: vi.fn(async () => {}) }))

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
afterEach(() => vi.unstubAllEnvs())
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./KhotbahContent')
}

describe('Khotbah publik', () => {
  it('demo: ringkasan + tautan keluar (bukan iframe); tag cache', async () => {
    const { KhotbahContent } = await load()
    const html = renderToStaticMarkup(await KhotbahContent())
    expect(html).toContain('Terang yang tidak padam')
    expect(html).toContain('Yohanes 1:5')
    expect(html).toContain('href="https://www.youtube.com/watch?v=demo"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).not.toContain('<iframe')
    expect((await import('next/cache')).cacheTag).toHaveBeenCalledWith('sermons', 'home')
  })
  it('tanpa video tidak ada tombol tonton; kosong → pesan', async () => {
    const { KhotbahContent } = await load()
    const d = await import('@/lib/data/sermons')
    await d.updateSermon('00000000-0000-4000-8000-0000000000b1', {
      title: 'T',
      preachedOn: '2026-12-13',
      preacher: '',
      verseRef: '',
      videoUrl: '',
      summary: '',
      status: 'terbit',
    })
    expect(renderToStaticMarkup(await KhotbahContent())).not.toContain('Tonton khotbah')
    await d.deleteSermon('00000000-0000-4000-8000-0000000000b1')
    expect(renderToStaticMarkup(await KhotbahContent())).toContain('Belum ada khotbah')
  })
  it('khotbah dan warta saling menaut: hanya bila warta minggu itu sudah terbit', async () => {
    const { KhotbahContent } = await load()
    const weeks = await import('@/lib/data/weeks')
    const content = await import('@/lib/weeks/content')
    const d = await import('@/lib/data/sermons')
    const monday = content.weekStart(new Date())
    const branch = (await weeks.getPrimaryBranchId())!
    await d.createSermon(branch, {
      title: 'Minggu ini',
      preachedOn: content.addDays(monday, 6),
      preacher: '',
      verseRef: '',
      videoUrl: '',
      summary: '',
      status: 'terbit',
    })
    const html = renderToStaticMarkup(await KhotbahContent())
    expect(html).toContain(`href="/warta/${monday}"`) // minggu ini terbit di data demo
    expect(html).toContain('Lihat warta ibadah minggu itu')
    // khotbah demo (13 Des) jatuh di minggu yang tidak punya warta terbit → tanpa tautan
    expect(html.match(/Lihat warta ibadah minggu itu/g)).toHaveLength(1)
    expect(html).toContain('id="00000000-0000-4000-8000-0000000000b1"') // jangkar untuk tautan dari warta
  })
})
