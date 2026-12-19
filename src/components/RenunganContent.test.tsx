import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('next/server', () => ({ connection: vi.fn(async () => {}) }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000/',
  USE_MOCK_DATA: 'true',
}
afterEach(() => vi.unstubAllEnvs())
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./RenunganContent')
}
const DEMO = '00000000-0000-4000-8000-0000000000d1'

describe('Renungan publik', () => {
  it('daftar: renungan demo bertaut ke detail; tag cache', async () => {
    const { RenunganList } = await load()
    const html = renderToStaticMarkup(await RenunganList())
    expect(html).toContain('Cukup untuk hari ini')
    expect(html).toContain(`href="/renungan/${DEMO}"`)
    expect((await import('next/cache')).cacheTag).toHaveBeenCalledWith('devotionals', 'menu')
  })
  it('daftar kosong bila tak ada yang tayang', async () => {
    const { RenunganList } = await load()
    const d = await import('@/lib/data/devotionals')
    await d.deleteDevotional(DEMO)
    expect(renderToStaticMarkup(await RenunganList())).toContain('Belum ada renungan')
  })
  it('detail: ayat, isi, penulis, tautan WhatsApp berisi alamat situs tanpa garis miring ganda', async () => {
    const { RenunganDetail } = await load()
    const html = renderToStaticMarkup(await RenunganDetail({ id: DEMO }))
    expect(html).toContain('Mazmur 23:1')
    expect(html).toContain('Alkitab TB')
    expect(html).toContain('Tim Renungan Demo')
    expect(html).toContain('Bagikan ke WhatsApp')
    expect(html).toContain('Doa hari ini')
    expect(html).toContain('aria-label="Ukuran huruf"')
    expect(html).toContain('href="/renungan"')
    expect(html).toContain(encodeURIComponent(`http://localhost:3000/renungan/${DEMO}`))
  })
  it('detail: kartu ayat hanya bila ada kutipan; foto tampil dengan deskripsi', async () => {
    const { RenunganDetail } = await load()
    const d = await import('@/lib/data/devotionals')
    const html = renderToStaticMarkup(await RenunganDetail({ id: DEMO }))
    expect(html).toContain(`href="/renungan/${DEMO}/kartu"`)
    expect(html).toContain('Simpan kartu ayat untuk story')
    expect(html).not.toContain('src="/media/')
    await d.updateDevotional(
      DEMO,
      {
        title: 'Cukup',
        publishOn: '2000-01-01',
        verseRef: '',
        verseQuote: '',
        verseAttribution: '',
        body: '',
        author: '',
        prayer: '',
        status: 'terbit',
        scope: 'church',
      },
      { mediaId: '11111111-1111-4111-8111-111111111111', width: 800, height: 600, alt: 'Jemaat' },
    )
    const withImg = renderToStaticMarkup(await RenunganDetail({ id: DEMO }))
    expect(withImg).toContain('src="/media/11111111-1111-4111-8111-111111111111"')
    expect(withImg).toContain('alt="Jemaat"')
    expect(withImg).not.toContain('kartu ayat')
  })
  it('detail: draf, terjadwal, atau tak ada → notFound', async () => {
    const { RenunganDetail } = await load()
    const d = await import('@/lib/data/devotionals')
    const input = (o = {}) => ({
      title: 'X',
      publishOn: '2000-01-01',
      verseRef: '',
      verseQuote: '',
      verseAttribution: '',
      body: '',
      author: '',
      prayer: '',
      status: 'draf' as const,
      scope: 'church' as const,
      ...o,
    })
    const draf = await d.createDevotional(null, input())
    const depan = await d.createDevotional(
      null,
      input({ status: 'terbit', publishOn: '2999-01-01' }),
    )
    for (const id of [draf, depan, '99999999-9999-4999-8999-999999999999'])
      await expect(RenunganDetail({ id })).rejects.toThrow('NOT_FOUND')
  })
})
