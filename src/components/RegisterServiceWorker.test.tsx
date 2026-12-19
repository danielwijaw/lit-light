import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

// useEffect tidak berjalan di renderToStaticMarkup; jalankan seketika agar isinya teruji.
vi.mock('react', async (orig) => ({
  ...(await orig<typeof import('react')>()),
  useEffect: (f: () => void) => f(),
}))
import { RegisterServiceWorker } from './RegisterServiceWorker'

afterEach(() => vi.unstubAllGlobals())

describe('RegisterServiceWorker', () => {
  it('mendaftarkan /sw.js berskop beranda tanpa tampilan; galat daftar diabaikan', async () => {
    const register = vi.fn().mockRejectedValue(new Error('ditolak'))
    vi.stubGlobal('navigator', { serviceWorker: { register } })
    expect(renderToStaticMarkup(<RegisterServiceWorker />)).toBe('')
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/', updateViaCache: 'none' })
    await Promise.resolve()
  })
  it('peramban tanpa service worker: tidak melakukan apa pun', () => {
    vi.stubGlobal('navigator', {})
    expect(renderToStaticMarkup(<RegisterServiceWorker />)).toBe('')
  })
})
