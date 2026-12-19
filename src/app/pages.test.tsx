import { Suspense } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const theme = vi.hoisted(() => ({ value: 'laut' }))
vi.mock('@/lib/data/church', () => ({
  getChurchTheme: async () => theme.value,
  getChurchTextScale: async () => 'sangat-besar',
}))

import Home from './page'
import KomselPage from './komsel/page'
import RootLayout, { metadata } from './layout'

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
    expect(metadata.title).toBe('Lit Light')
    expect(metadata.metadataBase).toBeInstanceOf(URL) // gambar OG tak menunjuk ke host kosong
  })
})
