import { afterEach, describe, expect, it, vi } from 'vitest'

async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries({
    BETTER_AUTH_SECRET: 'x'.repeat(32),
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    USE_MOCK_DATA: 'true',
  }))
    vi.stubEnv(k, v)
  const weeks = await import('./weeks')
  weeks.resetMockWeeks()
  return { weeks, warta: await import('./warta'), content: await import('@/lib/weeks/content') }
}
afterEach(() => {
  vi.unstubAllEnvs()
  vi.doUnmock('./weeks')
})

describe('loadWarta', () => {
  it('minggu tertentu atau terbaru; tanggal ngawur/bukan Senin → terbaru; belum terbit → null', async () => {
    const { warta, content } = await load()
    const now = content.weekStart(new Date())
    const a = await warta.loadWarta(now)
    expect(a?.startsOn).toBe(now)
    expect(a?.slides.length).toBeGreaterThan(2)
    expect(a?.church.name).toContain('Pelita')
    expect((await warta.loadWarta())?.startsOn).toBe(now)
    expect((await warta.loadWarta('ngawur'))?.startsOn).toBe(now)
    expect(await warta.loadWarta('2020-01-06')).toBeNull()
  })
  it('tanpa cabang atau tanpa minggu terbit → null', async () => {
    const { weeks } = await load()
    vi.doMock('./weeks', () => ({ ...weeks, getPrimaryBranchId: async () => null }))
    vi.resetModules()
    expect(await (await import('./warta')).loadWarta()).toBeNull()
    vi.doMock('./weeks', () => ({ ...weeks, listPublishedWeeks: async () => [] }))
    vi.resetModules()
    expect(await (await import('./warta')).loadWarta()).toBeNull()
  })
})
