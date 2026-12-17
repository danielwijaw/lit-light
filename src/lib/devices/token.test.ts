import { describe, expect, it } from 'vitest'
import { hashToken, isTokenShape, newToken } from './token'

describe('token perangkat', () => {
  it('acak, 43 karakter base64url, hash sha256 hex yang berbeda dari token', () => {
    const a = newToken()
    expect(a).not.toBe(newToken())
    expect(isTokenShape(a)).toBe(true)
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/)
    expect(hashToken(a)).not.toContain(a)
    expect(hashToken(a)).toBe(hashToken(a))
  })
  it('menolak bentuk yang bukan token', () => {
    for (const v of [
      undefined,
      null,
      42,
      '',
      'pendek',
      'x'.repeat(44),
      `${'a'.repeat(42)}!`,
      "' OR 1=1 --",
    ])
      expect(isTokenShape(v)).toBe(false)
  })
})
