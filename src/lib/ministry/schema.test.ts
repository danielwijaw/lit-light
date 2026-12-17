import { describe, expect, it } from 'vitest'
import { nextSunday, publicName, roleInputSchema, shiftDays, ymd } from './schema'

describe('roleInputSchema', () => {
  it('menerima nama + jumlah (string dari formulir dikonversi)', () => {
    expect(roleInputSchema.parse({ name: ' Singer ', headcount: '3' })).toEqual({
      name: 'Singer',
      headcount: 3,
    })
  })
  it('menolak nama kosong/panjang, jumlah 0, >20, pecahan, bukan angka', () => {
    for (const bad of [
      { name: '  ', headcount: 1 },
      { name: 'x'.repeat(61), headcount: 1 },
      { name: 'A', headcount: 0 },
      { name: 'A', headcount: 21 },
      { name: 'A', headcount: 1.5 },
      { name: 'A', headcount: 'banyak' },
    ])
      expect(roleInputSchema.safeParse(bad).success).toBe(false)
  })
})

describe('tanggal', () => {
  it('ymd menolak tanggal tak ada', () => {
    expect(ymd.safeParse('2026-12-20').success).toBe(true)
    expect(ymd.safeParse('2026-02-30').success).toBe(false)
    expect(ymd.safeParse('20-12-2026').success).toBe(false)
  })
  it('nextSunday: hari Minggu tetap, selain itu maju ke Minggu berikutnya (lintas bulan/tahun)', () => {
    expect(nextSunday('2026-12-20')).toBe('2026-12-20') // Minggu
    expect(nextSunday('2026-12-17')).toBe('2026-12-20') // Kamis
    expect(nextSunday('2026-12-21')).toBe('2026-12-27') // Senin
    expect(nextSunday('2026-12-29')).toBe('2027-01-03')
  })
  it('shiftDays', () => {
    expect(shiftDays('2026-12-20', 7)).toBe('2026-12-27')
    expect(shiftDays('2026-12-20', -20)).toBe('2026-11-30')
  })
})

describe('publicName', () => {
  it('panggilan bila ada; jika tidak nama depan + inisial nama akhir; satu kata apa adanya', () => {
    expect(publicName('Budi Santoso', 'Bud')).toBe('Bud')
    expect(publicName('Budi  Santoso', '  ')).toBe('Budi S.')
    expect(publicName('Maria Ulfa Wijaya', '')).toBe('Maria W.')
    expect(publicName('Cici', '')).toBe('Cici')
  })
})
