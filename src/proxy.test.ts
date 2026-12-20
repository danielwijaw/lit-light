import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { config, proxy } from './proxy'

afterEach(() => vi.unstubAllEnvs())

const withSession = (path = '/admin') =>
  new NextRequest(`http://localhost${path}`, {
    headers: { cookie: 'better-auth.session_token=abc' },
  })

describe('proxy', () => {
  it('tanpa cookie sesi, /admin dialihkan ke halaman masuk (tanpa cache)', () => {
    const res = proxy(new NextRequest('http://localhost/admin'))
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('http://localhost/admin/masuk')
    expect(res.headers.get('cache-control')).toBe('private, no-store')
  })

  it('langkah kode MFA terbuka tanpa cookie sesi', () => {
    const res = proxy(new NextRequest('http://localhost/admin/masuk/verifikasi'))
    expect(res.headers.get('location')).toBeNull()
  })

  it('halaman masuk terbuka tanpa sesi dan tetap bernonce', () => {
    const res = proxy(new NextRequest('http://localhost/admin/masuk'))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-security-policy')).toMatch(/'nonce-[^']+'/)
  })

  it('memasang CSP bernonce, nonce unik per permintaan, dan no-store', () => {
    const a = proxy(withSession())
    const b = proxy(withSession())
    const cspA = a.headers.get('content-security-policy') ?? ''
    const cspB = b.headers.get('content-security-policy') ?? ''
    expect(cspA).toMatch(/'nonce-[^']+'/)
    expect(cspA).not.toBe(cspB)
    expect(a.headers.get('cache-control')).toBe('private, no-store')
  })

  it('meneruskan nonce ke render lewat header permintaan', () => {
    const res = proxy(withSession())
    expect(res.headers.get('x-middleware-request-x-nonce')).toBeTruthy()
  })

  it('mengizinkan unsafe-eval hanya di development', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const res = proxy(withSession())
    expect(res.headers.get('content-security-policy')).toContain("'unsafe-eval'")
  })

  it('matcher: semua jalur kecuali internal Next dan berkas beraset', () => {
    const re = new RegExp(`^${config.matcher[0]}$`)
    // Berkas liar berekstensi apa pun HARUS lewat proxy (mode landing mengembalikan 404, bukan 500 dari rute dinamis).
    for (const p of [
      '/',
      '/admin',
      '/warta',
      '/api/cron/harian',
      '/landing',
      '/xmlrpc.php',
      '/x.png',
      '/x.txt',
      '/api/auth/x.js',
      '/media/x.png',
      '/landing/lain.webp.php',
    ])
      expect(re.test(p)).toBe(true)
    for (const p of [
      '/_next/static/a.js',
      '/icon.svg',
      '/icon-192.png',
      '/apple-touch-icon.png',
      '/sw.js',
      '/robots.txt',
      '/sitemap.xml',
      '/manifest.webmanifest',
      '/landing/hp-beranda.webp',
    ])
      expect(re.test(p)).toBe(false)
  })

  it('permintaan prefetch /admin dibiarkan lewat (tanpa pengalihan dan tanpa CSP)', () => {
    const res = proxy(
      new NextRequest('http://localhost/admin', { headers: { 'next-router-prefetch': '1' } }),
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('location')).toBeNull()
    expect(res.headers.get('content-security-policy')).toBeNull()
  })

  it('/admin berkode persen diperlakukan sebagai /admin (pengalihan masuk dan CSP bernonce)', () => {
    const res = proxy(new NextRequest('http://localhost/%61dmin'))
    expect(res.status).toBe(307)
    const ok = proxy(withSession('/%61dmin/jemaat'))
    expect(ok.headers.get('content-security-policy')).toMatch(/'nonce-[^']+'/)
  })

  it('halaman publik lewat tanpa diubah', () => {
    const res = proxy(new NextRequest('http://localhost/warta'))
    expect(res.status).toBe(200)
    expect(res.headers.get('x-middleware-rewrite')).toBeNull()
  })
})

describe('proxy: penukar LANDING_ONLY', () => {
  it('menyala: / ditulis ulang ke /landing', () => {
    vi.stubEnv('LANDING_ONLY', 'true')
    const res = proxy(new NextRequest('http://localhost/'))
    expect(res.headers.get('x-middleware-rewrite')).toBe('http://localhost/landing')
  })

  it('menyala: /admin, /warta, /api, dan /landing langsung ditulis ulang ke halaman 404 papan nomor lagu', () => {
    vi.stubEnv('LANDING_ONLY', 'true')
    for (const p of ['/admin', '/admin/masuk', '/warta', '/api/cron/harian', '/landing']) {
      const res = proxy(
        new NextRequest(`http://localhost${p}`, {
          headers: { cookie: 'better-auth.session_token=abc' },
        }),
      )
      expect(res.headers.get('x-middleware-rewrite')).toBe(
        'http://localhost/landing/tidak-ditemukan',
      )
    }
  })

  it('menyala: jalur berkode persen dan tak sah ikut 404; kartu OG (dengan hash) lolos', () => {
    vi.stubEnv('LANDING_ONLY', 'true')
    for (const p of ['/%61dmin', '/%2e%2e/admin', '/%E0%A4%A', '/x.png', '/%6Canding']) {
      expect(
        proxy(new NextRequest(`http://localhost${p}`)).headers.get('x-middleware-rewrite'),
      ).toBe('http://localhost/landing/tidak-ditemukan')
    }
    expect(proxy(new NextRequest('http://localhost/landing/opengraph-image')).status).toBe(200)
    expect(proxy(new NextRequest('http://localhost/landing/opengraph-image-1a2b3c')).status).toBe(
      200,
    )
    expect(
      proxy(new NextRequest('http://localhost/landing/opengraph-imageX')).headers.get(
        'x-middleware-rewrite',
      ),
    ).toBe('http://localhost/landing/tidak-ditemukan')
  })

  it('mati: /landing (juga berkode persen) 404 tanpa mencari halaman di DB; / tetap aplikasi', () => {
    for (const p of ['/landing', '/%6Canding', '/landing/x'])
      expect(
        proxy(new NextRequest(`http://localhost${p}`)).headers.get('x-middleware-rewrite'),
      ).toBe('http://localhost/landing/tidak-ditemukan')
    const res = proxy(new NextRequest('http://localhost/landing'))
    expect(res.headers.get('x-middleware-rewrite')).toBe('http://localhost/landing/tidak-ditemukan')
    expect(
      proxy(new NextRequest('http://localhost/')).headers.get('x-middleware-rewrite'),
    ).toBeNull()
  })
})
