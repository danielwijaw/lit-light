import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Pagination, pageFromQuery } from './Pagination'

const href = (n: number) => `/x?hal=${n}`

describe('pageFromQuery', () => {
  it('menjepit ke 1..total; bukan angka → 1', () => {
    expect(pageFromQuery('2', 5)).toBe(2)
    expect(pageFromQuery('0', 5)).toBe(1)
    expect(pageFromQuery('-3', 5)).toBe(1)
    expect(pageFromQuery('99', 5)).toBe(5)
    expect(pageFromQuery('abc', 5)).toBe(1)
    expect(pageFromQuery(undefined, 5)).toBe(1)
    expect(pageFromQuery('3', 0)).toBe(1)
  })
})

describe('Pagination', () => {
  it('satu halaman → tidak tampil', () => {
    expect(renderToStaticMarkup(<Pagination page={1} total={1} href={href} />)).toBe('')
  })
  it('halaman tengah: kedua arah bertaut; ujung: tombol nonaktif', () => {
    const mid = renderToStaticMarkup(<Pagination page={2} total={3} href={href} />)
    expect(mid).toContain('href="/x?hal=1"')
    expect(mid).toContain('href="/x?hal=3"')
    expect(mid).toContain('Halaman 2 dari 3')
    const first = renderToStaticMarkup(<Pagination page={1} total={3} href={href} />)
    expect(first).toContain('aria-disabled="true"')
    expect(first).not.toContain('rel="prev"')
    const last = renderToStaticMarkup(<Pagination page={3} total={3} href={href} />)
    expect(last).not.toContain('rel="next"')
    expect(last).toContain('rel="prev"')
  })
})
