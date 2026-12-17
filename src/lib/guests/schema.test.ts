import { describe, expect, it } from 'vitest'
import { guestFromForm, guestInputSchema, isOverdue, normalizeWa } from './schema'

describe('normalizeWa', () => {
  it('menormalkan 08…, +62…, 62…, dengan spasi/tanda', () => {
    expect(normalizeWa('0812-3456 789')).toBe('628123456789')
    expect(normalizeWa('+62 812 3456 789')).toBe('628123456789')
    expect(normalizeWa('628123456789')).toBe('628123456789')
    expect(normalizeWa('')).toBe('')
  })
  it('menolak nomor yang bukan seluler Indonesia', () => {
    expect(normalizeWa('12345')).toBeNull()
    expect(normalizeWa('0212345678')).toBeNull()
    expect(normalizeWa('abc')).toBeNull()
  })
})

describe('guestInputSchema / guestFromForm', () => {
  const fd = (o: Record<string, string | string[]>) => {
    const f = new FormData()
    for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) f.append(k, x)
    return f
  }
  it('menerima isian valid dan menormalkan WA', () => {
    const r = guestFromForm(
      fd({
        nickname: ' Budi ',
        wa: '08123456789',
        interests: ['komsel', 'didoakan'],
        consent: 'on',
      }),
    )
    expect(r.success && r.data).toMatchObject({
      nickname: 'Budi',
      wa: '628123456789',
      interests: ['komsel', 'didoakan'],
    })
  })
  it('tanpa persetujuan, tanpa nama, minat asing, WA salah → ditolak', () => {
    expect(guestFromForm(fd({ nickname: 'Budi' })).success).toBe(false)
    expect(guestFromForm(fd({ nickname: '', consent: 'on' })).success).toBe(false)
    expect(guestFromForm(fd({ nickname: 'B', interests: ['iklan'], consent: 'on' })).success).toBe(
      false,
    )
    expect(guestFromForm(fd({ nickname: 'B', wa: '123', consent: 'on' })).success).toBe(false)
  })
  it('batas panjang', () => {
    const r = guestInputSchema.safeParse({
      nickname: 'x'.repeat(61),
      wa: '',
      companions: '',
      interests: [],
      consent: true,
    })
    expect(r.success).toBe(false)
  })
})

describe('isOverdue', () => {
  const now = Date.parse('2026-12-20T00:00:00Z')
  it('hanya status baru yang lewat 7 hari', () => {
    expect(isOverdue({ status: 'baru', createdAt: '2026-12-12T00:00:00Z' }, now)).toBe(true)
    expect(isOverdue({ status: 'baru', createdAt: '2026-12-14T00:00:00Z' }, now)).toBe(false)
    expect(isOverdue({ status: 'dihubungi', createdAt: '2026-01-01T00:00:00Z' }, now)).toBe(false)
    expect(isOverdue({ status: 'baru', createdAt: '2020-01-01T00:00:00Z' })).toBe(true)
  })
})
