import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(''),
}))
// renderToStaticMarkup tidak menjalankan efek atau melekatkan ref: jalankan efek seketika, ref pertama = elemen palsu.
const bar = vi.hoisted(() => ({
  el: {
    style: {} as Record<string, string>,
    dataset: {} as Record<string, string>,
    parentElement: { setAttribute: () => {} },
  },
  calls: 0,
}))
vi.mock('react', async (orig) => ({
  ...(await orig<typeof import('react')>()),
  useEffect: (f: () => void) => f(),
  useRef: () => ({ current: bar.calls++ % 2 === 0 ? bar.el : null }),
}))
import { NavProgress, isBackgroundRequest, isInternalNavigation } from './NavProgress'

const here = new URL('http://gereja.test/kalender')
const click = (href: string, extra: Record<string, unknown> = {}) =>
  ({
    defaultPrevented: false,
    button: 0,
    target: { closest: () => ({ href, hasAttribute: () => false, target: '' }) },
    ...extra,
  }) as unknown as MouseEvent

describe('isInternalNavigation', () => {
  it('menghitung tautan ke halaman lain di situs yang sama', () => {
    expect(isInternalNavigation(click('http://gereja.test/warta'), here)).toBe(true)
    expect(isInternalNavigation(click('http://gereja.test/kalender?x=1'), here)).toBe(true)
  })
  it('mengabaikan halaman sama, situs lain, tab baru, unduhan, dan tombol modifikasi', () => {
    expect(isInternalNavigation(click('http://gereja.test/kalender#a'), here)).toBe(false)
    expect(isInternalNavigation(click('https://lain.test/'), here)).toBe(false)
    expect(isInternalNavigation(click('http://gereja.test/a', { ctrlKey: true }), here)).toBe(false)
    expect(isInternalNavigation(click('http://gereja.test/a', { button: 1 }), here)).toBe(false)
    expect(
      isInternalNavigation(click('http://gereja.test/a', { defaultPrevented: true }), here),
    ).toBe(false)
    const blank = click('http://gereja.test/a', {
      target: {
        closest: () => ({
          href: 'http://gereja.test/a',
          hasAttribute: () => false,
          target: '_blank',
        }),
      },
    })
    expect(isInternalNavigation(blank, here)).toBe(false)
    const dl = click('http://gereja.test/a', {
      target: {
        closest: () => ({ href: 'http://gereja.test/a', hasAttribute: () => true, target: '' }),
      },
    })
    expect(isInternalNavigation(dl, here)).toBe(false)
    expect(isInternalNavigation(click('', { target: { closest: () => null } }), here)).toBe(false)
  })
})

describe('isBackgroundRequest', () => {
  it('prefetch Next dan service worker tidak dihitung', () => {
    expect(isBackgroundRequest('/a', { headers: { 'Next-Router-Prefetch': '1' } })).toBe(true)
    expect(
      isBackgroundRequest(
        new Request('http://gereja.test/a', { headers: { 'next-router-prefetch': '1' } }),
      ),
    ).toBe(true)
    expect(isBackgroundRequest('/sw.js')).toBe(true)
    expect(isBackgroundRequest(new URL('http://gereja.test/sw.js?v=1'))).toBe(true)
    expect(isBackgroundRequest('/api/x')).toBe(false)
  })
})

describe('NavProgress', () => {
  let clickHandler: ((e: MouseEvent) => void) | undefined
  const native = vi.fn()
  beforeEach(() => {
    vi.useFakeTimers()
    bar.calls = 0
    bar.el.style = {}
    bar.el.dataset = {}
    clickHandler = undefined
    native.mockReset()
    vi.stubGlobal('window', { location: { href: here.href }, fetch: native })
    vi.stubGlobal('document', {
      addEventListener: (_: string, f: (e: MouseEvent) => void) => (clickHandler = f),
      removeEventListener: vi.fn(),
    })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('merender bar progres yang tersembunyi dan dapat dibaca pembaca layar', () => {
    const html = renderToStaticMarkup(<NavProgress />)
    expect(html).toContain('role="progressbar"')
    expect(html).toContain('aria-label="Memuat halaman"')
    expect(html).toContain('data-visible="false"')
  })

  it('permintaan cepat tidak memunculkan bar (tanpa kedip)', async () => {
    native.mockResolvedValue(new Response('ok'))
    renderToStaticMarkup(<NavProgress />)
    await (window.fetch as typeof fetch)('/api/x')
    await vi.advanceTimersByTimeAsync(500)
    expect(bar.el.dataset.visible).not.toBe('true')
  })

  it('permintaan lambat memunculkan bar, merambat, lalu penuh dan hilang', async () => {
    let done!: (r: Response) => void
    native.mockReturnValue(new Promise<Response>((r) => (done = r)))
    renderToStaticMarkup(<NavProgress />)
    const pending = (window.fetch as typeof fetch)('/api/x')
    await vi.advanceTimersByTimeAsync(130)
    expect(bar.el.dataset.visible).toBe('true')
    const first = bar.el.style.transform
    await vi.advanceTimersByTimeAsync(1000)
    expect(bar.el.style.transform).not.toBe(first) // merambat maju
    done(new Response('ok'))
    await pending
    expect(bar.el.style.transform).toBe('scaleX(1)')
    await vi.advanceTimersByTimeAsync(300)
    expect(bar.el.dataset.visible).not.toBe('true')
  })

  it('galat jaringan tetap menutup bar dan galatnya diteruskan', async () => {
    native.mockRejectedValue(new Error('offline'))
    renderToStaticMarkup(<NavProgress />)
    await expect((window.fetch as typeof fetch)('/api/x')).rejects.toThrow('offline')
    await vi.advanceTimersByTimeAsync(300)
    expect(bar.el.dataset.visible).not.toBe('true')
  })

  it('prefetch diteruskan tanpa menyalakan bar', async () => {
    native.mockResolvedValue(new Response('ok'))
    renderToStaticMarkup(<NavProgress />)
    await (window.fetch as typeof fetch)('/warta', { headers: { 'next-router-prefetch': '1' } })
    await vi.advanceTimersByTimeAsync(500)
    expect(bar.el.dataset.visible).not.toBe('true')
  })

  it('klik tautan internal menyalakan bar; jaring pengaman 15 dtk menutupnya', async () => {
    renderToStaticMarkup(<NavProgress />)
    clickHandler?.(click('http://gereja.test/warta'))
    clickHandler?.(click('http://gereja.test/renungan')) // klik kedua tak menggandakan
    await vi.advanceTimersByTimeAsync(130)
    expect(bar.el.dataset.visible).toBe('true')
    await vi.advanceTimersByTimeAsync(15_000)
    await vi.advanceTimersByTimeAsync(300)
    expect(bar.el.dataset.visible).not.toBe('true')
  })

  it('klik tautan luar atau halaman yang sama tidak menyalakan bar', async () => {
    renderToStaticMarkup(<NavProgress />)
    clickHandler?.(click('https://lain.test/'))
    await vi.advanceTimersByTimeAsync(500)
    expect(bar.el.dataset.visible).not.toBe('true')
  })
})
