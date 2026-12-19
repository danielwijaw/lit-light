import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import OfflinePage, { metadata } from './page'

describe('/offline', () => {
  it('statis, ramah, tidak diindeks, dengan jalan pulang ke beranda', () => {
    const html = renderToStaticMarkup(<OfflinePage />)
    expect(html).toContain('Sedang offline')
    expect(html).toContain('href="/"')
    expect(metadata.robots).toEqual({ index: false })
  })
})
