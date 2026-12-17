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
    expect((await import('next/cache')).cacheTag).toHaveBeenCalledWith('sermons', 'menu')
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
})
