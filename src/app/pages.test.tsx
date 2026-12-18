import { Suspense } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Home from './page'
import RootLayout, { metadata } from './layout'

describe('halaman', () => {
  it('beranda dibungkus Suspense dengan fallback', () => {
    const tree = Home()
    expect(tree.type).toBe(Suspense)
    expect(renderToStaticMarkup(tree.props.fallback)).toContain('Memuat')
  })

  it('layout memakai bahasa Indonesia dan membungkus isi', () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>isi</p>
      </RootLayout>,
    )
    expect(html).toContain('lang="id"')
    expect(html).toContain('data-theme="pelita"')
    expect(html).toContain('var-test') // variabel font terpasang di <html>
    expect(html).toContain('<p>isi</p>')
    expect(metadata.title).toBe('Lit Light')
  })
})
