import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/components/WartaContent', () => ({
  WartaContent: (p: { startsOn?: string; kertas?: string }) =>
    `warta:${p.startsOn ?? 'terbaru'}:${p.kertas ?? ''}`,
}))

import WartaTanggalPage from './[tanggal]/page'
import WartaPage from './page'

describe('rute warta', () => {
  it('dibungkus Suspense (fallback saat belum selesai)', () => {
    expect(renderToStaticMarkup(WartaPage({ searchParams: Promise.resolve({}) }))).toContain(
      'Memuat',
    )
    expect(
      renderToStaticMarkup(
        WartaTanggalPage({
          params: Promise.resolve({ tanggal: '2026-12-14' }),
          searchParams: Promise.resolve({}),
        }),
      ),
    ).toContain('Memuat')
  })
})
