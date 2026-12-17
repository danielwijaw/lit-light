import { describe, expect, it } from 'vitest'
import type { MemberRow } from '@/lib/data/members'
import { buildReport } from './report'

const NOW = new Date('2026-09-15T00:00:00Z')
let n = 0
const m = (o: Partial<MemberRow>): MemberRow => ({
  id: `id${++n}`,
  fullName: `Nama ${n}`,
  nickname: '',
  sex: null,
  birthDay: null,
  birthMonth: null,
  birthYear: null,
  wa: '',
  lifeStatus: 'hidup',
  baptizedOn: null,
  sidiOn: null,
  marriedOn: null,
  branchStatus: 'tetap',
  household: null,
  anonymizedAt: null,
  archive: null,
  ...o,
})
const hh = { id: 'h1', name: 'Keluarga A', address: '' }

describe('buildReport', () => {
  it('ringkasan: hidup, meninggal, anak, lansia, status cabang; anonim tidak masuk daftar orang', () => {
    const r = buildReport(
      [
        m({ birthYear: 1950 }), // 76
        m({ birthYear: 2015 }), // 11
        m({ birthYear: 1990, branchStatus: 'simpatisan' }),
        m({ lifeStatus: 'meninggal', birthYear: 1940 }),
        m({ birthYear: 1940, birthMonth: 9, birthDay: 1, anonymizedAt: '2026-01-01T00:00:00Z' }),
      ],
      NOW,
    )
    expect(r.totals).toEqual({ living: 3, deceased: 1, children: 1, elderly: 1 })
    expect(r.byBranchStatus).toEqual({ tetap: 3, simpatisan: 1 })
    expect(r.elderly.map((p) => p.age)).toEqual([76])
    expect(r.birthdays).toEqual([])
  })

  it('ulang tahun bulan ini diurut hari, tanpa hari di akhir', () => {
    const r = buildReport(
      [
        m({ fullName: 'C', birthMonth: 9 }),
        m({ fullName: 'B', birthMonth: 9, birthDay: 20, birthYear: 2000 }),
        m({ fullName: 'A', birthMonth: 9, birthDay: 2 }),
        m({ fullName: 'X', birthMonth: 8, birthDay: 2 }),
        m({ fullName: 'Z', birthMonth: 9, birthDay: 2, lifeStatus: 'meninggal' }),
      ],
      NOW,
    )
    expect(r.birthdays.map((b) => b.name)).toEqual(['A', 'B', 'C'])
    expect(r.birthdays[1].age).toBe(25)
  })

  it('ulang tahun pernikahan: pasangan satu rumah tangga jadi satu baris', () => {
    const r = buildReport(
      [
        m({ fullName: 'Siti', household: hh, marriedOn: '2005-09-11' }),
        m({ fullName: 'Andi', household: hh, marriedOn: '2005-09-11' }),
        m({ fullName: 'Lajang', marriedOn: '2010-09-03' }),
        m({ fullName: 'Lain', household: hh, marriedOn: '2005-10-11' }),
      ],
      NOW,
    )
    expect(r.anniversaries).toEqual([
      { names: ['Lajang'], day: 3, years: 16 },
      { names: ['Andi', 'Siti'], day: 11, years: 21 },
    ])
  })

  it('usia sidi (12–17 belum sidi), anak belum dibaptis, usia tak diketahui bukan anak', () => {
    const r = buildReport(
      [
        m({ fullName: 'Rani', birthYear: 2012, birthMonth: 1 }), // 14
        m({ fullName: 'Sidi', birthYear: 2012, birthMonth: 1, sidiOn: '2026-05-01' }),
        m({ fullName: 'Kecil', birthYear: 2020, baptizedOn: null }),
        m({ fullName: 'Baptis', birthYear: 2020, baptizedOn: '2021-01-01' }),
        m({ fullName: 'Dewasa', birthYear: 2000 }),
        m({ fullName: 'Misteri' }),
      ],
      NOW,
    )
    expect(r.sidiAge.map((p) => p.name)).toEqual(['Rani'])
    expect(r.unbaptizedChildren.map((p) => p.name)).toEqual(['Kecil', 'Rani', 'Sidi'])
    expect(r.totals.children).toBe(4)
  })

  it('rekap keluarga: anggota hidup + anak, tanpa rumah tangga di akhir', () => {
    const r = buildReport(
      [
        m({ household: hh, birthYear: 1980 }),
        m({ household: hh, birthYear: 2015 }),
        m({ household: hh, lifeStatus: 'meninggal' }),
        m({ household: { id: 'h0', name: 'Aaa', address: '' } }),
        m({}),
      ],
      NOW,
    )
    expect(r.households).toEqual([
      { id: 'h0', name: 'Aaa', living: 1, children: 0 },
      { id: 'h1', name: 'Keluarga A', living: 2, children: 1 },
      { id: null, name: 'Belum punya rumah tangga', living: 1, children: 0 },
    ])
  })

  it('pertumbuhan 5 tahun terakhir: lahir, baptis, sidi', () => {
    const r = buildReport(
      [
        m({ birthYear: 2026, baptizedOn: '2026-03-01' }),
        m({ birthYear: 2024, sidiOn: '2025-05-05' }),
        m({ birthYear: 2000 }),
      ],
      NOW,
    )
    expect(r.growth).toHaveLength(5)
    expect(r.growth[0]).toMatchObject({ year: 2026, born: 1, baptized: 1, sidi: 0 })
    expect(r.growth[1]).toMatchObject({ year: 2025, born: 0, baptized: 0, sidi: 1 })
    expect(r.growth[2].born).toBe(1)
  })
})

describe('buildReport dengan arsip', () => {
  it('arsip keluar dari daftar/jumlah, tetapi masuk pertumbuhan pindah/meninggal per tahun', () => {
    const r = buildReport(
      [
        m({ birthYear: 1990 }),
        m({ birthYear: 1950, archive: { on: '2026-03-01', reason: 'pindah' } }),
        m({ birthYear: 1940, archive: { on: '2026-04-01', reason: 'meninggal' } }),
        m({ archive: { on: '2025-04-01', reason: 'keluar' } }),
        m({ archive: { on: '2025-06-01', reason: 'lainnya' } }),
      ],
      NOW,
    )
    expect(r.totals.living).toBe(1)
    expect(r.elderly).toEqual([])
    expect(r.growth[0]).toMatchObject({ year: 2026, left: 1, died: 1 })
    expect(r.growth[1]).toMatchObject({ year: 2025, left: 2, died: 0 })
  })
})
