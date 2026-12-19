import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HomeSkeleton, ListSkeleton, PageSkeleton, Skeleton } from './Skeleton'

describe('Skeleton', () => {
  it('balok dekoratif tersembunyi dari pembaca layar', () => {
    expect(renderToStaticMarkup(<Skeleton className="h-4" />)).toContain('aria-hidden="true"')
  })
  it('setiap kerangka halaman memberi status "Memuat" ke pembaca layar', () => {
    for (const el of [
      <PageSkeleton key="p" />,
      <HomeSkeleton key="h" />,
      <ListSkeleton key="l" />,
    ]) {
      const html = renderToStaticMarkup(el)
      expect(html).toContain('role="status"')
      expect(html).toContain('aria-busy="true"')
      expect(html).toContain('Memuat')
    }
  })
  it('kerangka beranda memakai lebar kolom beranda, daftar memakai jumlah baris', () => {
    expect(renderToStaticMarkup(<HomeSkeleton />)).toContain('max-w-[26.6667rem]')
    const rows = renderToStaticMarkup(<ListSkeleton rows={3} />).match(/h-14/g)
    expect(rows).toHaveLength(3)
  })
})
