import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ set: undefined as undefined | ((v: string) => void) }))
vi.mock('react', async (orig) => ({
  ...(await orig<typeof import('react')>()),
  useState: (v: string) => [v, (state.set = vi.fn())],
}))
import { PrintControl } from './PrintControl'

afterEach(() => vi.unstubAllGlobals())

/** Cari semua elemen bertipe `type` di pohon React hasil pemanggilan komponen. */
function find(node: ReactNode, type: string, out: ReactElement<Record<string, unknown>>[] = []) {
  if (Array.isArray(node)) node.forEach((n) => find(n, type, out))
  else if (node && typeof node === 'object' && 'props' in node) {
    const el = node as ReactElement<{ children?: ReactNode }>
    if (el.type === type) out.push(el as ReactElement<Record<string, unknown>>)
    find(el.props.children, type, out)
  }
  return out
}

describe('PrintControl', () => {
  it('dua ukuran kertas + tombol cetak; ukuran awal terpilih', () => {
    const html = renderToStaticMarkup(<PrintControl initial="a5" />)
    expect(html).toContain('Kertas A4')
    expect(html).toContain('Kertas A5')
    expect(html).toContain('Cetak atau simpan PDF')
    expect(html).toMatch(
      /<input[^>]*value="a5"[^>]*checked=""|<input[^>]*checked=""[^>]*value="a5"/,
    )
  })

  it('memilih ukuran mengganti kelas halaman dan alamat; tombol membuka dialog cetak', () => {
    const page = { classList: { remove: vi.fn(), add: vi.fn() } }
    const replaceState = vi.fn()
    const print = vi.fn()
    vi.stubGlobal('document', { querySelector: () => page })
    vi.stubGlobal('window', {
      location: { href: 'http://localhost/warta' },
      history: { replaceState },
      print,
    })
    const tree = PrintControl({ initial: 'a4' })
    const [, a5] = find(tree, 'input')
    ;(a5.props.onChange as () => void)()
    expect(page.classList.remove).toHaveBeenCalledWith('warta-a4', 'warta-a5')
    expect(page.classList.add).toHaveBeenCalledWith('warta-a5')
    expect(String(replaceState.mock.calls[0][2])).toBe('http://localhost/warta?kertas=a5')
    expect(state.set).toHaveBeenCalledWith('a5')
    ;(find(tree, 'button')[0].props.onClick as () => void)()
    expect(print).toHaveBeenCalled()
  })
})
