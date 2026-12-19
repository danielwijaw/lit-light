import { describe, expect, it } from 'vitest'
import { householdClashes, householdMatesOnDay, monthBounds } from './household'

const hh = new Map([
  ['a', 'H1'],
  ['b', 'H1'],
  ['c', 'H1'],
  ['d', 'H2'],
  ['e', 'H2'],
])
const slot = (memberId: string, serviceDate: string, status = 'scheduled') => ({
  memberId,
  serviceDate,
  status,
})

describe('householdClashes', () => {
  it('dua anggota satu rumah tangga di hari yang sama (peran berbeda pun) → peringatan', () => {
    const r = householdClashes([slot('a', '2026-12-20'), slot('b', '2026-12-20')], hh)
    expect(r).toEqual([{ serviceDate: '2026-12-20', householdId: 'H1', memberIds: ['a', 'b'] }])
  })
  it('hari berbeda, rumah tangga berbeda, atau tanpa rumah tangga → bukan bentrok', () => {
    expect(
      householdClashes(
        [
          slot('a', '2026-12-20'),
          slot('b', '2026-12-27'),
          slot('d', '2026-12-20'),
          slot('x', '2026-12-20'),
          slot('y', '2026-12-20'),
        ],
        hh,
      ),
    ).toEqual([])
  })
  it('orang yang sama di dua peran hari itu bukan bentrok; penugasan yang sudah digantikan tidak dihitung', () => {
    expect(householdClashes([slot('a', '2026-12-20'), slot('a', '2026-12-20')], hh)).toEqual([])
    expect(
      householdClashes([slot('a', '2026-12-20'), slot('b', '2026-12-20', 'swapped')], hh),
    ).toEqual([])
  })
  it('beberapa bentrok diurutkan tanggal lalu rumah tangga; anggota ketiga ikut tercantum', () => {
    const r = householdClashes(
      [
        slot('e', '2026-12-27'),
        slot('d', '2026-12-27'),
        slot('c', '2026-12-20'),
        slot('a', '2026-12-20'),
        slot('b', '2026-12-20'),
        slot('d', '2026-12-20'),
        slot('e', '2026-12-20'),
      ],
      hh,
    )
    expect(r.map((c) => `${c.serviceDate}/${c.householdId}`)).toEqual([
      '2026-12-20/H1',
      '2026-12-20/H2',
      '2026-12-27/H2',
    ])
    expect(r[0]!.memberIds).toEqual(['a', 'b', 'c'])
  })
})

describe('householdMatesOnDay', () => {
  const day = [slot('a', 'x'), slot('d', 'x'), slot('c', 'x', 'swapped')]
  it('anggota serumah yang sudah bertugas hari itu (bukan diri sendiri, bukan yang digantikan)', () => {
    expect(householdMatesOnDay('b', day, hh)).toEqual(['a'])
    expect(householdMatesOnDay('a', day, hh)).toEqual([])
    expect(householdMatesOnDay('e', day, hh)).toEqual(['d'])
  })
  it('tanpa rumah tangga → kosong', () => {
    expect(householdMatesOnDay('x', day, hh)).toEqual([])
  })
})

describe('monthBounds', () => {
  it('awal dan akhir bulan, termasuk Februari kabisat', () => {
    expect(monthBounds('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(monthBounds('2027-02')).toEqual({ from: '2027-02-01', to: '2027-02-28' })
    expect(monthBounds('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  })
})
