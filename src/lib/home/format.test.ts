import { describe, expect, it } from 'vitest'
import { dayLabelShort } from './agenda'
import { boardSongs, excerpt, mapsLink, sundayShort, timeGlyphs } from './format'

describe('format beranda', () => {
  it('tanggal papan tanpa tahun; digit jam jadi ubin', () => {
    expect(sundayShort('2026-12-14')).toBe('Minggu, 20 Desember')
    expect(timeGlyphs('07:00')).toEqual(['0', '7', '.', '0', '0'])
  })
  it('kutipan renungan: paragraf pertama, dipotong di batas kata', () => {
    expect(excerpt('Pendek.\n\nKedua.')).toBe('Pendek.')
    const long = excerpt(`${'kata '.repeat(60)}`, 50)
    expect(long.endsWith('…')).toBe(true)
    expect(long.length).toBeLessThanOrEqual(51)
    expect(excerpt('')).toBe('')
  })
  it('tautan peta menyandikan alamat', () => {
    expect(mapsLink('Jl. A & B')).toContain('query=Jl.%20A%20%26%20B')
  })
  it('lagu papan: urut dan tanpa duplikat', () => {
    expect(boardSongs([{ songs: ['A', 'B'] }, { songs: ['B', 'C'] }])).toEqual(['A', 'B', 'C'])
  })
  it('hari singkat dari tanggal', () => {
    expect(dayLabelShort('2026-12-23')).toBe('Rab')
    expect(dayLabelShort('2026-12-20')).toBe('Min')
  })
})
