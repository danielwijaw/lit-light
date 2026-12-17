import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('next/server', () => ({ connection: vi.fn(async () => {}) }))

import { CopyButton } from './CopyButton'
import { TayangPlayer } from './TayangPlayer'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.doUnmock('@/lib/data/church')
  vi.doUnmock('@/lib/data/weeks')
})

describe('TayangPlayer', () => {
  it('menampilkan slide pertama dengan penghitung', () => {
    const html = renderToStaticMarkup(
      <TayangPlayer
        slides={[
          { kicker: 'Gereja', title: 'Minggu, 20 Desember 2026', lines: ['Adven IV'] },
          { kicker: 'Pukul 07.00', title: 'Raya', lines: [] },
        ]}
      />,
    )
    expect(html).toContain('Minggu, 20 Desember 2026')
    expect(html).toContain('Adven IV')
    expect(html).toContain('1 / 2')
    expect(html).toContain('aria-live="polite"')
  })
})

describe('CopyButton', () => {
  it('label bawaan dan label khusus', () => {
    expect(renderToStaticMarkup(<CopyButton text="x" />)).toContain('Salin')
    expect(renderToStaticMarkup(<CopyButton text="x" label="Salin teks" />)).toContain('Salin teks')
  })
})

describe('TayangContent', () => {
  async function load(env: Record<string, string>) {
    vi.resetModules()
    const base = {
      BETTER_AUTH_SECRET: 'x'.repeat(32),
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    }
    for (const [k, v] of Object.entries({ ...base, ...env })) vi.stubEnv(k, v)
    return (await import('./TayangContent')).TayangContent
  }

  it('mode mock: memuat slide minggu berjalan', async () => {
    const TayangContent = await load({ USE_MOCK_DATA: 'true' })
    const html = renderToStaticMarkup(await TayangContent())
    expect(html).toContain('Gereja Pelita Kasih (Demo)')
    expect(html).toContain('1 / ')
  })

  it('belum terbit → pesan sederhana', async () => {
    vi.resetModules()
    vi.stubEnv('USE_MOCK_DATA', 'true')
    vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
    vi.doMock('@/lib/data/church', () => ({ getChurchProfile: async () => null }))
    vi.doMock('@/lib/data/weeks', () => ({
      getPrimaryBranchId: async () => null,
      getPublishedWeek: async () => null,
    }))
    const { TayangContent } = await import('./TayangContent')
    expect(renderToStaticMarkup(await TayangContent())).toContain('belum diterbitkan')
  })
})
