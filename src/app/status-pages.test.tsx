import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { fakeSite } from '../../tests/helpers/site'

const site = vi.hoisted(() => ({ fail: false }))
vi.mock('@/lib/data/site', async () => ({
  getSiteChrome: async () => {
    if (site.fail) throw new Error('db down')
    return (await import('../../tests/helpers/site')).fakeSite
  },
}))

import ErrorPage from './error'
import GlobalError from './global-error'
import NotFound, { metadata } from './not-found'

describe('404', () => {
  it('ramah: penjelasan, jalan pulang, tidak diindeks, dengan header situs', async () => {
    const html = renderToStaticMarkup(await NotFound())
    expect(html).toContain('404')
    expect(html).toContain('Halaman tidak ditemukan')
    expect(html).toContain('href="/"')
    expect(html).toContain('href="/warta"')
    expect(html).toContain(fakeSite.churchName) // header situs
    expect(metadata.robots).toEqual({ index: false })
  })
  it('data situs gagal dibaca → tetap tampil tanpa header', async () => {
    site.fail = true
    const html = renderToStaticMarkup(await NotFound())
    site.fail = false
    expect(html).toContain('Halaman tidak ditemukan')
    expect(html).not.toContain(fakeSite.churchName)
  })
})

describe('galat', () => {
  it('halaman galat: tanpa pesan teknis, kode hanya bila ada, tombol coba lagi', () => {
    const reset = vi.fn()
    const err = Object.assign(new Error('SELECT * FROM members gagal'), { digest: 'abc123' })
    const html = renderToStaticMarkup(<ErrorPage error={err} reset={reset} />)
    expect(html).toContain('Ada yang tidak berjalan')
    expect(html).toContain('Coba lagi')
    expect(html).toContain('kode abc123')
    expect(html).not.toContain('SELECT')
    expect(renderToStaticMarkup(<ErrorPage error={new Error('x')} reset={reset} />)).not.toContain(
      'kode',
    )
  })
  it('galat kerangka: berdiri sendiri dengan <html>, tema bawaan, tautan biasa', () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error('x')} reset={() => {}} />)
    expect(html).toContain('<html lang="id" data-theme="pelita"')
    expect(html).toContain('Situs sedang bermasalah')
    expect(html).toContain('href="/"')
  })
})
