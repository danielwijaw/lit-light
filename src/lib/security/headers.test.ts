import { describe, expect, it } from 'vitest'
import { adminCsp, baseSecurityHeaders, nextHeaderRules, publicCsp } from './headers'

describe('publicCsp', () => {
  it('menutup framing, object, dan base-uri', () => {
    const csp = publicCsp(false)
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("base-uri 'self'")
    expect(csp).not.toContain('unsafe-eval')
  })

  it('mengizinkan unsafe-eval hanya saat dev', () => {
    expect(publicCsp(true)).toContain("'unsafe-eval'")
  })
})

describe('adminCsp', () => {
  it('memakai nonce dan tanpa unsafe-inline', () => {
    const csp = adminCsp('abc123', false)
    expect(csp).toContain("'nonce-abc123'")
    // Regresi F-03: strict-dynamic memblokir <script src> tanpa nonce dari shell PPR statis.
    expect(csp).not.toContain('strict-dynamic')
    expect(csp).toMatch(/script-src 'self' 'nonce-abc123' 'sha256-[A-Za-z0-9+/=]+'/)
    expect(csp).not.toContain('unsafe-inline')
    expect(csp).not.toContain('unsafe-eval')
  })

  it('mengizinkan unsafe-eval hanya saat dev', () => {
    expect(adminCsp('n', true)).toContain("'unsafe-eval'")
  })
})

describe('nextHeaderRules', () => {
  it('memasang header dasar di semua rute dan CSP publik di luar /admin', () => {
    const [all, pub] = nextHeaderRules(false)
    expect(all.headers).toBe(baseSecurityHeaders)
    expect(baseSecurityHeaders.map((h) => h.key)).toContain('Strict-Transport-Security')
    expect(pub.source).toContain('?!admin')
    expect(pub.headers[0].key).toBe('Content-Security-Policy')
  })
})
