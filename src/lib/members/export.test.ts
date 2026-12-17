import { describe, expect, it } from 'vitest'
import type { MemberRow } from '@/lib/data/members'
import { parseCsv } from './csv'
import { birthCell, membersToCsv } from './export'
import { parseMemberCsv } from './import'

const row = (o: Partial<MemberRow> = {}): MemberRow => ({
  id: 'i',
  fullName: 'Budi',
  nickname: '',
  sex: 'L',
  birthDay: 17,
  birthMonth: 8,
  birthYear: 1980,
  wa: '628123456789',
  lifeStatus: 'hidup',
  baptizedOn: '2000-01-30',
  sidiOn: null,
  marriedOn: null,
  branchStatus: 'tetap',
  anonymizedAt: null,
  archive: null,
  household: { id: 'h', name: 'Keluarga B', address: 'Jl. A, No. 1' },
  ...o,
})

describe('birthCell', () => {
  it('semua tingkat kelengkapan', () => {
    expect(birthCell(row())).toBe('1980-08-17')
    expect(birthCell(row({ birthDay: null }))).toBe('1980-08')
    expect(birthCell(row({ birthDay: null, birthMonth: null }))).toBe('1980')
    expect(birthCell(row({ birthYear: null }))).toBe('--08-17')
    expect(birthCell(row({ birthYear: null, birthDay: null }))).toBe('')
    expect(birthCell(row({ birthDay: null, birthMonth: null, birthYear: null }))).toBe('')
  })
})

describe('membersToCsv', () => {
  it('judul = kolom impor; sel berbahaya diamankan; hasil ekspor dapat diimpor kembali', () => {
    const csv = membersToCsv([
      row(),
      row({ fullName: '=HYPERLINK("http://x")', birthYear: null, household: null, wa: '' }),
    ])
    const table = parseCsv(csv)
    expect(table[0]).toContain('nama_lengkap')
    expect(table[1][11]).toBe('Jl. A, No. 1')
    expect(table[2][0].startsWith("'=")).toBe(true)
    const back = parseMemberCsv(csv)
    expect(back.fatal).toBeNull()
    expect(back.rows[0]).toMatchObject({
      input: {
        fullName: 'Budi',
        birthYear: 1980,
        baptizedOn: '2000-01-30',
        household: { name: 'Keluarga B', address: 'Jl. A, No. 1' },
      },
    })
    expect(back.rows[1]).toMatchObject({
      input: { fullName: '=HYPERLINK("http://x")', birthYear: null, birthMonth: 8, birthDay: 17 },
    })
  })
  it('tanpa jemaat: hanya judul', () => {
    expect(parseCsv(membersToCsv([]))).toHaveLength(1)
  })
})
