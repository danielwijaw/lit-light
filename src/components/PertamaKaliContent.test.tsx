import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/server', () => ({ connection: vi.fn(async () => {}) }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.doUnmock('@/lib/data/church')
})

describe('PertamaKaliContent', () => {
  it('mode mock: nama gereja demo + nomor penyambut demo', async () => {
    vi.resetModules()
    for (const [k, v] of Object.entries({
      USE_MOCK_DATA: 'true',
      BETTER_AUTH_SECRET: 'x'.repeat(32),
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    }))
      vi.stubEnv(k, v)
    const { PertamaKaliContent } = await import('./PertamaKaliContent')
    const html = renderToStaticMarkup(await PertamaKaliContent({ terima: false }))
    expect(html).toContain('Gereja Pelita Kasih (Demo)')
    expect(html).toContain('wa.me/628100000000')
  })
  it('tanpa profil gereja → nama bawaan', async () => {
    vi.resetModules()
    vi.stubEnv('USE_MOCK_DATA', 'true')
    vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
    vi.doMock('@/lib/data/church', () => ({ getChurchProfile: async () => null }))
    const { PertamaKaliContent } = await import('./PertamaKaliContent')
    expect(renderToStaticMarkup(await PertamaKaliContent({ terima: true }))).toContain('Lit Light')
  })
})
