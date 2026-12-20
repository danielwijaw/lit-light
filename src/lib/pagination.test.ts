import { describe, expect, it } from 'vitest'
import { pageWindow, paginate } from './pagination'

describe('paginate', () => {
  const items = Array.from({ length: 45 }, (_, i) => i + 1)
  it('memotong per halaman dan menghitung rentang', () => {
    const p = paginate(items, '2')
    expect(p.rows[0]).toBe(21)
    expect(p.rows).toHaveLength(20)
    expect([p.page, p.pages, p.from, p.to, p.count]).toEqual([2, 3, 21, 40, 45])
  })
  it('halaman terakhir sebagian; nomor ngawur dijepit', () => {
    expect(paginate(items, '3').rows).toHaveLength(5)
    expect(paginate(items, '99').page).toBe(3)
    expect(paginate(items, '-4').page).toBe(1)
    expect(paginate(items, 'abc').page).toBe(1)
    expect(paginate(items, undefined).page).toBe(1)
  })
  it('daftar kosong: satu halaman, rentang 0', () => {
    const p = paginate([], undefined)
    expect([p.pages, p.from, p.to, p.count]).toEqual([1, 0, 0, 0])
  })
})

describe('pageWindow', () => {
  it('menyingkat dengan titik-titik di sekitar halaman aktif', () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3])
    expect(pageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10])
    expect(pageWindow(2, 10)).toEqual([1, 2, 3, null, 10])
  })
})
