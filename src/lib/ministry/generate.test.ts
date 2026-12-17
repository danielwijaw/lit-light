import { describe, expect, it } from 'vitest'
import { generateRoster, type GenInput } from './generate'
import { generateInputSchema, sundaysOf } from './schema'

const DATES = ['2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27']
const base = (o: Partial<GenInput> = {}): GenInput => ({
  dates: DATES,
  roles: [{ id: 'r1', name: 'Singer', headcount: 1 }],
  pool: { r1: ['a', 'b'] },
  existing: [],
  blocked: {},
  lastServed: {},
  maxPerMonth: 2,
  ...o,
})
const who = (r: ReturnType<typeof generateRoster>) =>
  r.picks.map((p) => `${p.serviceDate.slice(8)}:${p.memberId}`)

describe('generateRoster', () => {
  it('bergiliran adil dan deterministik', () => {
    const r = generateRoster(base())
    expect(who(r)).toEqual(['06:a', '13:b', '20:a', '27:b'])
    expect(r.unfilled).toEqual([])
    expect(who(generateRoster(base()))).toEqual(who(r))
  })
  it('yang paling lama tidak bertugas didahulukan (riwayat bulan lalu)', () => {
    const r = generateRoster(base({ lastServed: { a: '2026-11-29' }, dates: [DATES[0]] }))
    expect(who(r)).toEqual(['06:b'])
  })
  it('menghormati tanggal berhalangan', () => {
    const r = generateRoster(base({ blocked: { '2026-12-06': ['a'], '2026-12-13': ['b'] } }))
    expect(who(r).slice(0, 2)).toEqual(['06:b', '13:a'])
  })
  it('batas per bulan: slot dibiarkan kosong dan dilaporkan', () => {
    const r = generateRoster(base({ maxPerMonth: 1 }))
    expect(r.picks).toHaveLength(2)
    expect(r.unfilled).toEqual([
      { roleId: 'r1', serviceDate: '2026-12-20', missing: 1 },
      { roleId: 'r1', serviceDate: '2026-12-27', missing: 1 },
    ])
  })
  it('satu orang satu peran per hari; peran langka dilayani dulu', () => {
    const r = generateRoster(
      base({
        dates: [DATES[0]],
        roles: [
          { id: 'r1', name: 'Singer', headcount: 1 },
          { id: 'r2', name: 'Kolektan', headcount: 1 },
        ],
        pool: { r1: ['a', 'b'], r2: ['a'] },
      }),
    )
    expect(r.picks).toEqual([
      { roleId: 'r2', memberId: 'a', serviceDate: DATES[0] },
      { roleId: 'r1', memberId: 'b', serviceDate: DATES[0] },
    ])
  })
  it('jadwal yang ada tidak diubah, tetap dihitung; hanya sisa slot diisi; di luar rentang diabaikan', () => {
    const r = generateRoster(
      base({
        roles: [{ id: 'r1', name: 'Singer', headcount: 2 }],
        pool: { r1: ['a', 'b', 'c'] },
        existing: [
          { roleId: 'r1', memberId: 'a', serviceDate: '2026-12-06' },
          { roleId: 'r1', memberId: 'z', serviceDate: '2027-01-03' },
        ],
        dates: [DATES[0]],
      }),
    )
    expect(who(r)).toEqual(['06:b'])
    expect(generateRoster(base({ pool: {} })).unfilled).toHaveLength(4)
  })
})

describe('sundaysOf & generateInputSchema', () => {
  it('Minggu dalam bulan', () => {
    expect(sundaysOf('2026-12')).toEqual(DATES.slice(0, 1).concat(DATES.slice(1)))
    expect(sundaysOf('2027-01')).toEqual([
      '2027-01-03',
      '2027-01-10',
      '2027-01-17',
      '2027-01-24',
      '2027-01-31',
    ])
  })
  it('validasi', () => {
    expect(generateInputSchema.parse({ month: '2026-12', max: '2' })).toEqual({
      month: '2026-12',
      max: 2,
    })
    for (const bad of [
      { month: '2026-13', max: 2 },
      { month: '12-2026', max: 2 },
      { month: '2026-12', max: 0 },
      { month: '2026-12', max: 9 },
    ])
      expect(generateInputSchema.safeParse(bad).success).toBe(false)
  })
})
