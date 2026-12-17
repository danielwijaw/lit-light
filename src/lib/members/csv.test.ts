import { describe, expect, it } from 'vitest'
import { csvCell, parseCsv, toCsv } from './csv'

describe('parseCsv', () => {
  it('baris dasar, CRLF, baris terakhir tanpa akhir baris, dan BOM', () => {
    expect(parseCsv('﻿a,b\r\n1,2\r\n3,4')).toEqual([
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ])
    expect(parseCsv('a\n\nb')).toEqual([['a'], [''], ['b']])
    expect(parseCsv('')).toEqual([])
  })
  it('kutip: koma, baris baru, kutip ganda di dalam sel; kutip di tengah sel apa adanya', () => {
    expect(parseCsv('"a,b","c\nd","e ""f"""\nx"y,z')).toEqual([
      ['a,b', 'c\nd', 'e "f"'],
      ['x"y', 'z'],
    ])
  })
  it('mendeteksi titik koma (Excel Indonesia) dan tab; koma dalam kutip tidak dihitung', () => {
    expect(parseCsv('a;b;c\n1;2;3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ])
    expect(parseCsv('a\tb\n1\t2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
    expect(parseCsv('"a,b,c";d\n1;2')).toEqual([
      ['a,b,c', 'd'],
      ['1', '2'],
    ])
    expect(parseCsv('a,b;c\n1,2;3')[0]).toEqual(['a', 'b;c'])
  })
})

describe('csvCell / toCsv', () => {
  it('melindungi dari rumus Excel dan memberi kutip bila perlu', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    for (const s of ['+1', '-1', '@a', '\tx'])
      expect(csvCell(s).startsWith("'") || csvCell(s).startsWith('"\'')).toBe(true)
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('a;b')).toBe('"a;b"')
    expect(csvCell('x\ny')).toBe('"x\ny"')
    expect(csvCell(null)).toBe('')
    expect(csvCell(undefined)).toBe('')
    expect(csvCell(7)).toBe('7')
    expect(csvCell('biasa')).toBe('biasa')
  })
  it('BOM + CRLF, dan bisa dibaca kembali', () => {
    const out = toCsv([
      ['a', 'b,c'],
      ['1', 'say "hi"'],
    ])
    expect(out.startsWith('﻿')).toBe(true)
    expect(out.endsWith('\r\n')).toBe(true)
    expect(parseCsv(out)).toEqual([
      ['a', 'b,c'],
      ['1', 'say "hi"'],
    ])
  })
})
