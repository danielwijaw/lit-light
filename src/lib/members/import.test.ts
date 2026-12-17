import { describe, expect, it } from 'vitest'
import {
  COLUMNS,
  MAX_CHARS,
  MAX_ROWS,
  memberKey,
  parseBirth,
  parseDate,
  parseMemberCsv,
  TEMPLATE,
} from './import'

const H = COLUMNS.join(',')

describe('parseBirth / parseDate', () => {
  it('semua bentuk tanggal lahir', () => {
    expect(parseBirth('1980-08-17')).toEqual({ year: '1980', month: '08', day: '17' })
    expect(parseBirth('1980-8')).toEqual({ year: '1980', month: '8', day: '' })
    expect(parseBirth('1980')).toEqual({ year: '1980', month: '', day: '' })
    expect(parseBirth('17/8/1980')).toEqual({ year: '1980', month: '8', day: '17' })
    expect(parseBirth('--08-17')).toEqual({ year: '', month: '08', day: '17' })
    expect(parseBirth('')).toEqual({ year: '', month: '', day: '' })
    expect(parseBirth('kemarin')).toBeNull()
  })
  it('tanggal biasa', () => {
    expect(parseDate('2000-01-30')).toBe('2000-01-30')
    expect(parseDate('5/3/2001')).toBe('2001-03-05')
    expect(parseDate('')).toBe('')
    expect(parseDate('30 Januari')).toBeNull()
  })
})

describe('parseMemberCsv', () => {
  it('templat bawaan sah dan terbaca penuh', () => {
    const r = parseMemberCsv(TEMPLATE)
    expect(r.fatal).toBeNull()
    expect(r.rows).toHaveLength(1)
    expect(r.rows[0]).toMatchObject({
      line: 2,
      input: {
        fullName: 'Budi Santoso',
        sex: 'L',
        birthDay: 17,
        birthMonth: 8,
        birthYear: 1980,
        wa: '6281234567890',
        baptizedOn: '2000-01-30',
        sidiOn: null,
        marriedOn: '2008-05-04',
        household: { mode: 'new', name: 'Keluarga Santoso', address: 'Jl. Contoh No. 1' },
      },
    })
  })
  it('kolom boleh diacak/sebagian; kosong = bawaan; huruf besar diterima; titik koma', () => {
    const r = parseMemberCsv('Nama_Lengkap;Jenis_Kelamin;STATUS_CABANG\nAni;p;Simpatisan')
    expect(r.rows[0]).toMatchObject({
      input: {
        fullName: 'Ani',
        sex: 'P',
        branchStatus: 'simpatisan',
        lifeStatus: 'hidup',
        household: { mode: 'none' },
      },
    })
  })
  it('baris kosong dilewati; nomor baris menghitung baris berkas', () => {
    const r = parseMemberCsv(`nama_lengkap\r\n\r\nSatu\r\n,\r\nDua`)
    expect(r.rows.map((x) => x.line)).toEqual([3, 5])
  })
  it('galat per baris menyebut kolom, tanpa menggagalkan baris lain', () => {
    const r = parseMemberCsv(
      `${H}\nOke,,,,,,,,,,,\n,Bud,,,,,,,,,,\nAni,,X,,,,,,,,,\nBudi,,,31/02/2000,,,,,,,,\nCici,,,kemarin,,,,,,,,\nDedi,,,,12345,,,,,,,\nEli,,,,,,,,,30 Jan,,`,
    )
    expect(r.rows[0]).toHaveProperty('input')
    const err = (i: number) => ('errors' in r.rows[i] ? r.rows[i].errors.join(' | ') : '')
    expect(err(1)).toContain('nama_lengkap: wajib diisi')
    expect(err(2)).toContain('jenis_kelamin: isian tidak valid')
    expect(err(3)).toContain('tanggal_lahir')
    expect(err(4)).toContain('tanggal_lahir: gunakan')
    expect(err(5)).toContain('wa: nomor WhatsApp tidak valid')
    expect(err(6)).toContain('menikah')
  })
  it('galat menyeluruh: kosong, tanpa nama_lengkap, kolom asing (termasuk nik), terlalu banyak/besar', () => {
    expect(parseMemberCsv('  \n ').fatal).toContain('Belum ada isi')
    expect(parseMemberCsv('panggilan\nA').fatal).toContain('nama_lengkap')
    expect(parseMemberCsv('nama_lengkap,nik\nA,3171').fatal).toContain('Kolom tidak dikenal: nik')
    expect(
      parseMemberCsv(
        `nama_lengkap\n${Array(MAX_ROWS + 1)
          .fill('A')
          .join('\n')}`,
      ).fatal,
    ).toContain('Terlalu banyak')
    expect(parseMemberCsv('x'.repeat(MAX_CHARS + 1)).fatal).toContain('terlalu besar')
  })
  it('memberKey: abaikan huruf besar dan spasi ganda; bedakan tanggal lahir', () => {
    const a = { fullName: ' Budi  Santoso', birthDay: 1, birthMonth: 2, birthYear: 1990 }
    expect(memberKey(a)).toBe(memberKey({ ...a, fullName: 'budi santoso' }))
    expect(memberKey(a)).not.toBe(memberKey({ ...a, birthYear: 1991 }))
  })
})
