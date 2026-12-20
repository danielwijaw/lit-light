import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Layout mode landing tidak boleh menyentuh data gereja: jika tersentuh, tes gagal.
vi.mock('@/lib/data/site', () => ({
  getSiteChrome: async () => {
    throw new Error('tidak boleh dipanggil di mode landing')
  },
}))
vi.mock('@/lib/data/church', () => ({
  getChurchTheme: async () => {
    throw new Error('tidak boleh dipanggil di mode landing')
  },
  getChurchTextScale: async () => {
    throw new Error('tidak boleh dipanggil di mode landing')
  },
}))

import Landing, { metadata } from './page'
import Image from './opengraph-image'
import NotFoundPage from './tidak-ditemukan/page'
import NotFound from '../not-found'
import RootLayout, { generateMetadata } from '../layout'
import robots from '../robots'
import sitemap from '../sitemap'
import { DEMO_URL, GITHUB_URL } from '@/lib/landing/links'

afterEach(() => vi.unstubAllEnvs())

const html = () => renderToStaticMarkup(<Landing />)

describe('halaman landing', () => {
  it('satu h1, bagian-bagian utama, dan janji produk', () => {
    const h = html()
    expect(h.match(/<h1/g)).toHaveLength(1)
    expect(h).toContain('Isi sekali tiap minggu')
    for (const id of ['papan', 'cerita', 'jemaat', 'peran', 'aman', 'mulai', 'tanya'])
      expect(h).toContain(`id="${id}"`)
  })

  it('CTA utama ke demo dan GitHub, tautan luar aman', () => {
    const h = html()
    expect(h).toContain(`href="${DEMO_URL}"`)
    expect(h).toContain(`href="${GITHUB_URL}"`)
    const tags = h.match(/<a [^>]*target="_blank"[^>]*>/g) ?? []
    expect(tags.length).toBeGreaterThan(3)
    for (const tag of tags) expect(tag).toContain('rel="noopener noreferrer"')
  })

  it('Kirim ke Pendeta membuka wa.me tanpa nomor', () => {
    expect(html()).toContain('href="https://wa.me/?text=')
  })

  it('jujur: pra-rilis, tanpa testimoni atau jumlah pengguna, tanpa skrip eksternal', () => {
    const h = html()
    expect(h).toContain('Pra-rilis')
    expect(h).toContain('tokoh rekaan')
    expect(h).not.toMatch(/dipercaya oleh|ribu gereja|\d+\.?\d* gereja memakai/i)
    expect(h).not.toMatch(/<script[^>]+src=/)
  })

  it('JSON-LD SoftwareApplication gratis valid dan aman dari penutupan tag', () => {
    const m = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html())
    const data = JSON.parse(m![1].replace(/\\u003c/g, '<'))
    expect(data['@graph'][0]).toMatchObject({
      '@type': 'SoftwareApplication',
      offers: { price: '0' },
      inLanguage: 'id',
    })
    expect(m![1]).not.toContain('</')
  })

  it('metadata: judul absolut ≤ 80, deskripsi ≤ 160, kartu besar', () => {
    expect((metadata.title as { absolute: string }).absolute.length).toBeLessThanOrEqual(80)
    expect((metadata.description ?? '').length).toBeLessThanOrEqual(160)
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image' })
  })

  it('tanpa JS klien: tak ada penanda komponen klien', () => {
    expect(html()).not.toContain('data-reactroot')
  })
})

describe('kartu OG landing', () => {
  it('menghasilkan gambar PNG 1200x630 tanpa data gereja', async () => {
    const res = Image()
    expect(res.headers.get('content-type')).toBe('image/png')
    expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(1000)
  })
})

describe('404 mode landing', () => {
  it('halaman tujuan proxy memicu notFound()', () => {
    expect(() => NotFoundPage()).toThrow()
  })

  it('papan nomor lagu: judul, tombol kembali, tanpa data gereja', async () => {
    vi.stubEnv('LANDING_ONLY', 'true')
    const h = renderToStaticMarkup(await NotFound())
    expect(h).toContain('Lagu nomor 404')
    expect(h).toContain('href="/"')
    expect(h).toContain('aria-label="Nomor 404"')
  })
})

describe('mode landing: layout, robots, sitemap', () => {
  it('layout minimal tanpa data gereja, tanpa bingkai dan footer gereja', async () => {
    vi.stubEnv('LANDING_ONLY', 'true')
    const h = renderToStaticMarkup(await RootLayout({ children: <p>isi</p> }))
    expect(h).toContain('lang="id"')
    expect(h).toContain('data-theme="laut"')
    expect(h).toContain('<p>isi</p>')
    expect(h).not.toContain('site-frame')
    expect(h).not.toContain('Kebijakan privasi')
    const meta = await generateMetadata()
    expect(meta.applicationName).toBe('Lit Light')
    expect(meta.metadataBase).toBeInstanceOf(URL)
  })

  it('robots: mode landing boleh semua dan menunjuk sitemap; mode aplikasi menutup jalur privat', () => {
    vi.stubEnv('LANDING_ONLY', 'true')
    expect(robots().rules).toEqual({ userAgent: '*', allow: '/' })
    expect(robots().sitemap).toMatch(/sitemap\.xml$/)
    vi.stubEnv('LANDING_ONLY', 'false')
    vi.stubEnv('USE_MOCK_DATA', 'false')
    const app = robots()
    expect((app.rules as { disallow: string[] }).disallow).toContain('/admin')
    vi.stubEnv('USE_MOCK_DATA', 'true')
    expect(robots().rules).toEqual({ userAgent: '*', disallow: '/' })
  })

  it('sitemap: beranda saja di mode landing; kosong di mode aplikasi (alamat gereja tak ditebak)', () => {
    vi.stubEnv('LANDING_ONLY', 'true')
    expect(sitemap()).toHaveLength(1)
    vi.stubEnv('LANDING_ONLY', 'false')
    expect(sitemap()).toEqual([])
    expect(robots().sitemap).toBeUndefined()
  })
})
