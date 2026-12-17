import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/components/PrivasiContent', () => ({ PrivasiContent: async () => 'privasi' }))

import PrivasiPage from './page'

describe('rute privasi', () => {
  it('dibungkus Suspense', () => {
    expect(renderToStaticMarkup(PrivasiPage())).toContain('Memuat')
  })
})
