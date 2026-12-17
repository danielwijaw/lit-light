import { describe, expect, it } from 'vitest'
import { slugify, slugSchema } from './slug'

describe('slug', () => {
  it('menerima alamat wajar', () => {
    expect(slugSchema.safeParse('tentang-kami').success).toBe(true)
    expect(slugSchema.safeParse('natal2026').success).toBe(true)
  })
  it('menolak yang dipakai sistem, format salah, dan terlalu panjang', () => {
    for (const bad of [
      'admin',
      'kalender',
      'pertama-kali',
      'api',
      'Tentang',
      'a b',
      '-x',
      'x-',
      'a--b',
      '',
      'x'.repeat(41),
      '_next',
    ])
      expect(slugSchema.safeParse(bad).success, bad).toBe(false)
  })
  it('slugify', () => {
    expect(slugify('Tentang Kami!')).toBe('tentang-kami')
    expect(slugify('  Pelayanan   Anak & Remaja ')).toBe('pelayanan-anak-remaja')
    expect(slugify('Café Natal')).toBe('cafe-natal')
    expect(slugify('!!!')).toBe('')
    expect(slugify('a'.repeat(39) + ' bb')).toBe('a'.repeat(39))
  })
})
