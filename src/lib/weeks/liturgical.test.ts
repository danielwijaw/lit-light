import { describe, expect, it } from 'vitest'
import { easterSunday, liturgicalName } from './liturgical'

describe('easterSunday', () => {
  it('tanggal Paskah yang diketahui', () => {
    expect(easterSunday(2024)).toBe('2024-03-31')
    expect(easterSunday(2025)).toBe('2025-04-20')
    expect(easterSunday(2026)).toBe('2026-04-05')
    expect(easterSunday(2027)).toBe('2027-03-28')
    expect(easterSunday(2038)).toBe('2038-04-25')
  })
})

describe('liturgicalName', () => {
  it('Adven I–IV 2026 (Natal jatuh hari Jumat)', () => {
    expect(liturgicalName('2026-11-29')).toBe('Minggu Adven I')
    expect(liturgicalName('2026-12-06')).toBe('Minggu Adven II')
    expect(liturgicalName('2026-12-13')).toBe('Minggu Adven III')
    expect(liturgicalName('2026-12-20')).toBe('Minggu Adven IV')
    expect(liturgicalName('2026-12-27')).toBe('Minggu sesudah Natal')
  })
  it('Natal jatuh pada hari Minggu: Adven IV seminggu sebelumnya', () => {
    expect(liturgicalName('2022-12-18')).toBe('Minggu Adven IV')
    expect(liturgicalName('2022-12-25')).toBe('Hari Natal')
    expect(liturgicalName('2022-11-27')).toBe('Minggu Adven I')
  })
  it('masa Paskah 2026', () => {
    expect(liturgicalName('2026-02-22')).toBe('Minggu Pra-Paskah I')
    expect(liturgicalName('2026-03-22')).toBe('Minggu Pra-Paskah V')
    expect(liturgicalName('2026-03-29')).toBe('Minggu Palma')
    expect(liturgicalName('2026-04-05')).toBe('Minggu Paskah')
    expect(liturgicalName('2026-04-12')).toBe('Minggu Paskah II')
    expect(liturgicalName('2026-05-17')).toBe('Minggu Paskah VII')
    expect(liturgicalName('2026-05-24')).toBe('Minggu Pentakosta')
    expect(liturgicalName('2026-05-31')).toBe('Minggu Trinitas')
  })
  it('minggu biasa → kosong', () => {
    expect(liturgicalName('2026-08-16')).toBe('')
    expect(liturgicalName('2026-02-15')).toBe('')
    expect(liturgicalName('2026-06-07')).toBe('')
  })
})
