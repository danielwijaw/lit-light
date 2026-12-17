import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('next/server', () => ({ connection: vi.fn(async () => {}) }))

const base = { BETTER_AUTH_SECRET: 'x'.repeat(32), NEXT_PUBLIC_APP_URL: 'http://localhost:3000' }
afterEach(() => {
  vi.unstubAllEnvs()
  vi.doUnmock('@/lib/data/church')
})

async function load(env: Record<string, string>) {
  vi.resetModules()
  for (const [k, v] of Object.entries({ ...base, ...env })) vi.stubEnv(k, v)
  return import('./HomeContent')
}

describe('HomeContent', () => {
  it('mode mock: papan minggu berjalan + tag cache', async () => {
    const { HomeContent } = await load({ USE_MOCK_DATA: 'true' })
    const html = renderToStaticMarkup(await HomeContent())
    expect(html).toContain('Gereja Pelita Kasih (Demo)')
    expect(html).toContain('Terang yang tidak padam')
    expect(html).toContain('Renungan terbaru')
    expect(html).toContain('Bersih-bersih gereja')
    expect(html).toContain('Khotbah terbaru')
    expect(html).toContain('Cukup untuk hari ini')
    const { cacheTag } = await import('next/cache')
    expect(cacheTag).toHaveBeenCalledWith('home', 'menu', 'devotionals', 'announcements', 'sermons')
    expect(cacheTag).toHaveBeenCalledWith(expect.stringMatching(/^week:/))
  })

  it('gereja belum diatur → pesan sederhana', async () => {
    vi.resetModules()
    for (const [k, v] of Object.entries({ ...base, USE_MOCK_DATA: 'true' })) vi.stubEnv(k, v)
    vi.doMock('@/lib/data/church', () => ({ getChurchProfile: async () => null }))
    vi.doMock('@/lib/data/weeks', () => ({
      getPrimaryBranchId: async () => null,
      getPublishedWeek: async () => null,
    }))
    const { HomeContent } = await import('./HomeContent')
    const html = renderToStaticMarkup(await HomeContent())
    expect(html).toContain('belum diatur')
    vi.doUnmock('@/lib/data/weeks')
  })
})
