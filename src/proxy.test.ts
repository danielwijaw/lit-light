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

  it('hanya mencocokkan /admin', () => {
    expect(config.matcher[0].source).toBe('/admin/:path*')
  })
})
