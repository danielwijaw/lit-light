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
  return import('./PengumumanContent')
}
const input = (o = {}) => ({
  kind: 'umum' as const,
  title: 'X',
  body: '',
  startsOn: '2000-01-01',
  endsOn: '2999-01-01',
  status: 'terbit' as const,
  familyConsent: false,
  scope: 'church' as const,
  ...o,
})

describe('Pengumuman publik', () => {
  it('demo tampil; tag cache', async () => {
    const { PengumumanContent } = await load()
    const html = renderToStaticMarkup(await PengumumanContent())
    expect(html).toContain('Bersih-bersih gereja')
    expect(html).not.toContain('Kabar jemaat')
    expect((await import('next/cache')).cacheTag).toHaveBeenCalledWith('announcements', 'menu')
  })
  it('kabar jemaat terpisah; dukacita tenang (tanpa kartu berwarna); tanpa izin keluarga tersembunyi', async () => {
    const { PengumumanContent } = await load()
    const d = await import('@/lib/data/announcements')
    await d.createAnnouncement(
      null,
      input({ kind: 'sukacita', title: 'Lahir Bayi', familyConsent: true }),
    )
    await d.createAnnouncement(
      null,
      input({
        kind: 'dukacita',
        title: 'Berduka Cita',
        body: 'Penghiburan Kamis',
        familyConsent: true,
      }),
    )
    await d.createAnnouncement(null, input({ kind: 'dukacita', title: 'Tanpa Izin' }))
    const html = renderToStaticMarkup(await PengumumanContent())
    expect(html).toContain('Kabar jemaat')
    expect(html).toContain('Lahir Bayi')
    expect(html).toContain('Penghiburan Kamis')
    expect(html).not.toContain('Tanpa Izin')
    expect(html).toMatch(/border-ink\/30[^>]*><h3[^>]*>Berduka Cita/)
    expect(html).toMatch(/bg-card[^>]*><h3[^>]*>Lahir Bayi/)
  })
  it('kosong → pesan', async () => {
    const { PengumumanContent } = await load()
    const d = await import('@/lib/data/announcements')
    await d.deleteAnnouncement('00000000-0000-4000-8000-0000000000a1')
    expect(renderToStaticMarkup(await PengumumanContent())).toContain('Belum ada pengumuman')
  })
})
