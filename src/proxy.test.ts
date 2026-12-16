import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { config, proxy } from './proxy'

afterEach(() => vi.unstubAllEnvs())

describe('proxy', () => {
  it('memasang CSP bernonce, nonce unik per permintaan, dan no-store', () => {
    const a = proxy(new NextRequest('http://localhost/admin'))
    const b = proxy(new NextRequest('http://localhost/admin'))
    const cspA = a.headers.get('content-security-policy') ?? ''
    const cspB = b.headers.get('content-security-policy') ?? ''
    expect(cspA).toMatch(/'nonce-[^']+'/)
    expect(cspA).not.toBe(cspB)
    expect(a.headers.get('cache-control')).toBe('private, no-store')
  })

  it('meneruskan nonce ke render lewat header permintaan', () => {
    const res = proxy(new NextRequest('http://localhost/admin'))
    expect(res.headers.get('x-middleware-request-x-nonce')).toBeTruthy()
  })

  it('mengizinkan unsafe-eval hanya di development', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const res = proxy(new NextRequest('http://localhost/admin'))
    expect(res.headers.get('content-security-policy')).toContain("'unsafe-eval'")
  })

  it('hanya mencocokkan /admin', () => {
    expect(config.matcher[0].source).toBe('/admin/:path*')
  })
})
