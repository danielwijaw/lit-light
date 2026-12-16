import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Home from './page'
import RootLayout, { metadata } from './layout'

describe('halaman', () => {
  it('beranda menampilkan nama dan tagline', () => {
    const html = renderToStaticMarkup(<Home />)
    expect(html).toContain('Lit Light')
    expect(html).toContain('Pelita kecil untuk gereja kecil')
  })

  it('layout memakai bahasa Indonesia dan membungkus isi', () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>isi</p>
      </RootLayout>,
    )
    expect(html).toContain('<html lang="id" data-theme="pelita">')
    expect(html).toContain('<p>isi</p>')
    expect(metadata.title).toBe('Lit Light')
  })
})
