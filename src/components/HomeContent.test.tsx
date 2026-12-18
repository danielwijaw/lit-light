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
    expect(html).toContain('Renungan hari ini')
    expect(html).toContain('Cukup untuk hari ini')
    expect(html).toContain('Kota Contoh')
    expect(html).toContain('Ada 4 komsel di Kota Contoh')
    expect(html).toContain('Baru pertama kali datang?')
    expect(html).toContain('Doa Tengah Minggu')
    expect(html).toContain('https://wa.me/?text=')
    expect(html).toContain('Cabang lain')
    const { cacheTag } = await import('next/cache')
    expect(cacheTag).toHaveBeenCalledWith(
      'home',
      'menu',
      'devotionals',
      'church',
      'komsel',
      'calendar',
    )
    expect(cacheTag).toHaveBeenCalledWith(expect.stringMatching(/^week:/))
  })

  it('ulang tahun berizin tampil di Kabar jemaat (diambil langsung, hanya nama tampilan); tanpa persetujuan tidak', async () => {
    const { HomeContent } = await load({ USE_MOCK_DATA: 'true' })
    // Andi Contoh lahir 3 Mei (mock); 2027-05-03 adalah Senin.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-05-05T05:00:00Z') })
    const members = await import('@/lib/data/members')
    const family = await import('@/lib/data/family')
    const { getPrimaryBranchId } = await import('@/lib/data/weeks')
    const branch = (await getPrimaryBranchId())!
    family.resetMockFamily()
    const andi = (await members.searchMembers(branch, 'Andi'))[0].id
    expect(renderToStaticMarkup(await HomeContent())).not.toContain('Berulang tahun pekan ini')
    await family.grantConsent(
      branch,
      andi,
      { purpose: 'ulang_tahun', method: 'lisan', grantedBy: null },
      'u1',
    )
    const html = renderToStaticMarkup(await HomeContent())
    expect(html).toContain('Berulang tahun pekan ini')
    expect(html).toContain('Andi C.')
    expect(html).not.toContain('Andi Contoh')
    const { cacheTag } = await import('next/cache')
    expect(cacheTag).not.toHaveBeenCalledWith(expect.stringContaining('birthday'))
    vi.useRealTimers()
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
