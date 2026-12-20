import { Suspense } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const theme = vi.hoisted(() => ({ value: 'laut' }))
const site = vi.hoisted(() => ({
  value: {
    churchName: 'GKI Contoh',
    hasChurch: true,
    tagline: '',
    city: '',
    address: '',
    officeHours: '',
    officeWa: '',
    logoMediaId: null as string | null,
    menu: [],
    branches: [] as string[],
  },
}))
vi.mock('@/lib/data/site', () => ({ getSiteChrome: async () => site.value }))
vi.mock('@/lib/data/church', () => ({
  getChurchTheme: async () => theme.value,
  getChurchTextScale: async () => 'sangat-besar',
}))

import Home from './page'
import KomselPage from './komsel/page'
import RootLayout, { generateMetadata } from './layout'

describe('halaman', () => {
  it('beranda dibungkus Suspense dengan fallback', () => {
    const tree = Home()
    expect(tree.type).toBe(Suspense)
    expect(renderToStaticMarkup(tree.props.fallback)).toContain('Memuat')
  })

  it('halaman komsel dibungkus Suspense dengan fallback', () => {
    const tree = KomselPage({ searchParams: Promise.resolve({}) })
    expect(tree.type).toBe(Suspense)
    expect(renderToStaticMarkup(tree.props.fallback)).toContain('Memuat')
  })

  it('layout memakai bahasa Indonesia, tema gereja, dan membungkus isi', async () => {
    const html = renderToStaticMarkup(
      await RootLayout({
        children: <p>isi</p>,
      }),
    )
    expect(html).toContain('lang="id"')
    expect(html).toContain('data-theme="laut"')
    expect(html).toContain('data-size="sangat-besar"')
    expect(html).toContain('var-test') // variabel font terpasang di <html>
    expect(html).toContain('<p>isi</p>')
    expect(html).toContain('site-frame') // bingkai desktop untuk semua halaman publik (D-79)
    expect(html).toContain('Kebijakan privasi') // footer tunggal untuk semua halaman publik
  })

  it('metadata: nama + logo gereja bila ada; tanpa itu Lit Light + lambang pelita bawaan', async () => {
    const meta = await generateMetadata()
    expect(meta.metadataBase).toBeInstanceOf(URL) // gambar OG tak menunjuk ke host kosong
    expect(meta.title).toEqual({ default: 'GKI Contoh', template: '%s · GKI Contoh' })
    expect(meta.icons).toEqual({ icon: '/icon.svg', apple: '/apple-touch-icon.png' })
    expect(meta.openGraph).toMatchObject({ siteName: 'GKI Contoh' })
    expect(meta.description).toBe('Jadwal ibadah, warta, renungan, dan pengumuman GKI Contoh.')
    site.value = { ...site.value, logoMediaId: 'abc', tagline: 'Rumah bagi semua' }
    const withLogo = await generateMetadata()
    expect(withLogo.icons).toEqual({ icon: '/media/abc', apple: '/media/abc' })
    expect(withLogo.description).toBe('Rumah bagi semua')
    site.value = {
      ...site.value,
      hasChurch: false,
      churchName: 'Lit Light',
      tagline: '',
      logoMediaId: null,
    }
    const bare = await generateMetadata()
    expect(bare.title).toMatchObject({ default: 'Lit Light' })
    expect(bare.description).toBe('Pelita kecil untuk gereja kecil.')
  })
})
