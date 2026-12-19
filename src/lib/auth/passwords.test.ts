import { describe, expect, it } from 'vitest'
import {
  checkPassword,
  generateTempPassword,
  PASSWORD_PROBLEM_TEXT,
  syntheticEmail,
  usernameSchema,
} from './passwords'

describe('checkPassword', () => {
  it('minimal 8 karakter (D-70), maksimal 128', () => {
    expect(checkPassword('abc123x')).toBe('pendek')
    expect(checkPassword('kopi-susu')).toBeNull()
    expect(checkPassword('a1'.repeat(65))).toBe('panjang')
  })
  it('menolak sandi umum tanpa membedakan huruf besar/kecil, dan huruf berulang', () => {
    expect(checkPassword('Password123')).toBe('umum')
    expect(checkPassword('12345678')).toBe('umum')
    expect(checkPassword('aaaaaaaa')).toBe('umum')
  })
  it('menolak sandi yang sama dengan nama pengguna', () => {
    expect(checkPassword('Sari.Dewi1', 'sari.dewi1')).toBe('sama_pengguna')
    expect(checkPassword('Sari.Dewi1', 'orang.lain')).toBeNull()
  })
  it('setiap masalah punya teks Indonesia', () => {
    for (const k of ['pendek', 'panjang', 'umum', 'sama_pengguna'] as const)
      expect(PASSWORD_PROBLEM_TEXT[k].length).toBeGreaterThan(10)
  })
})

describe('generateTempPassword', () => {
  it('12 karakter tanpa huruf/angka yang mudah tertukar, berbeda tiap kali, lolos pemeriksaan', () => {
    const a = generateTempPassword()
    expect(a).toHaveLength(12)
    expect(a).toMatch(/^[a-zA-Z2-9]+$/)
    expect(a).not.toMatch(/[0OlI1]/)
    expect(generateTempPassword()).not.toBe(a)
    expect(checkPassword(a)).toBeNull()
    expect(generateTempPassword(20)).toHaveLength(20)
  })
})

describe('usernameSchema', () => {
  it('menormalkan ke huruf kecil dan membatasi karakter', () => {
    expect(usernameSchema.parse('  Sari.Dewi_1 ')).toBe('sari.dewi_1')
    expect(usernameSchema.safeParse('ab').success).toBe(false)
    expect(usernameSchema.safeParse('x'.repeat(31)).success).toBe(false)
    expect(usernameSchema.safeParse('sari dewi').success).toBe(false)
    expect(usernameSchema.safeParse('sari@gereja').success).toBe(false)
  })
})

describe('syntheticEmail', () => {
  it('memakai domain .invalid yang tak bisa dikirimi apa pun', () => {
    expect(syntheticEmail('sari')).toBe('sari@pengurus.litlight.invalid')
  })
})
