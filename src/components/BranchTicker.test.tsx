import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// renderToStaticMarkup tidak menjalankan efek atau melekatkan ref: jalankan efek seketika dengan ukuran palsu.
const dom = vi.hoisted(() => ({ text: 100, box: 300, observed: 0, ran: false }))
vi.mock('react', async (orig) => {
  const real = await orig<typeof import('react')>()
  let n = 0
  return {
    ...real,
    // Sekali per render pohon: setState di dalam render memicu render ulang, jadi efek tak boleh diulang.
    useEffect: (f: () => (() => void) | void) => {
      if (dom.ran) return
      dom.ran = true
      f()
    },
    useRef: () => ({
      current: n++ % 2 === 0 ? { clientWidth: dom.box } : { offsetWidth: dom.text },
    }),
  }
})
import { BranchTicker, overflows } from './BranchTicker'

beforeEach(() => {
  dom.text = 100
  dom.box = 300
  dom.observed = 0
  dom.ran = false
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        dom.observed++
      }
      disconnect() {}
    },
  )
})

describe('overflows', () => {
  it('hanya true bila teks lebih lebar dari kotak (lebih dari 1px)', () => {
    expect(overflows(100, 300)).toBe(false)
    expect(overflows(300.5, 300)).toBe(false)
    expect(overflows(301.5, 300)).toBe(true)
  })
})

describe('BranchTicker', () => {
  const names = ['Timur', 'Barat']
  it('muat → semua nama diam, tanpa gerak', () => {
    const html = renderToStaticMarkup(<BranchTicker names={names} />)
    expect(html).toContain('Timur  •  Barat')
    expect(html).not.toContain('marquee-track')
    expect(dom.observed).toBe(1)
  })
  it('kepotong → berjalan', () => {
    dom.text = 500
    const html = renderToStaticMarkup(<BranchTicker names={names} />)
    expect(html).toContain('marquee-track')
  })
})
