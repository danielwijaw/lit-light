import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/components/KeuanganContent', () => ({
  KeuanganContent: (p: { viaLink?: boolean }) => `keuangan:${p.viaLink}`,
}))

import KeuanganPage from './page'

describe('rute keuangan', () => {
  it('dibungkus Suspense (fallback saat belum selesai)', () => {
    expect(renderToStaticMarkup(KeuanganPage({ searchParams: Promise.resolve({}) }))).toContain(
      'Memuat',
    )
  })
})
