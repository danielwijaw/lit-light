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
    for (const p of ['/', '/admin', '/warta', '/api/cron/harian', '/landing'])
      expect(re.test(p)).toBe(true)
    for (const p of [
      '/_next/static/a.js',
      '/icon.svg',
      '/robots.txt',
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

  it('menyala: kartu OG landing lolos', () => {
    vi.stubEnv('LANDING_ONLY', 'true')
    expect(proxy(new NextRequest('http://localhost/landing/opengraph-image')).status).toBe(200)
  })

  it('mati: /landing 404 lewat halaman 404 aplikasi, / tetap aplikasi', () => {
    const res = proxy(new NextRequest('http://localhost/landing'))
    expect(res.headers.get('x-middleware-rewrite')).toBe('http://localhost/halaman-tidak-ditemukan')
    expect(
      proxy(new NextRequest('http://localhost/')).headers.get('x-middleware-rewrite'),
    ).toBeNull()
  })
})
