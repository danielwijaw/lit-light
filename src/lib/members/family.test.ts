import { describe, expect, it } from 'vitest'
import {
  consentProblem,
  deriveFamily,
  relationFromForm,
  toEdgeRow,
  wouldCycle,
  type Edge,
} from './family'

const P = (id: string, a: string, b: string, subtype = 'kandung'): Edge => ({
  id,
  a,
  b,
  type: 'parent_of',
  subtype,
  marriedOn: null,
})
const S = (id: string, a: string, b: string, marriedOn: string | null = null): Edge => ({
  id,
  a,
  b,
  type: 'spouse_of',
  subtype: 'menikah',
  marriedOn,
})
const fd = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const U1 = '11111111-1111-4111-8111-111111111111'
const U2 = '22222222-2222-4222-8222-222222222222'

// kakek G → ayah F (+ istri M) → anak me, saudara sib; me → cucu gc
const edges = [
  P('1', 'G', 'F'),
  P('2', 'F', 'me'),
  P('3', 'M', 'me', 'tiri'),
  P('4', 'F', 'sib'),
  P('5', 'me', 'kid'),
  P('6', 'kid', 'gc'),
  S('7', 'F', 'M', '1990-05-01'),
]

describe('deriveFamily', () => {
  it('orang tua, anak, pasangan, saudara, kakek-nenek, cucu', () => {
    const f = deriveFamily('me', edges)
    expect(f.parents.map((p) => [p.personId, p.subtype])).toEqual([
      ['F', 'kandung'],
      ['M', 'tiri'],
    ])
    expect(f.children.map((c) => c.personId)).toEqual(['kid'])
    expect(f.siblings).toEqual(['sib'])
    expect(f.grandparents).toEqual(['G'])
    expect(f.grandchildren).toEqual(['gc'])
    expect(f.spouses).toEqual([])
    const ayah = deriveFamily('F', edges)
    expect(ayah.spouses).toEqual([
      { personId: 'M', edgeId: '7', subtype: 'menikah', marriedOn: '1990-05-01' },
    ])
    expect(deriveFamily('M', edges).spouses[0].personId).toBe('F')
  })
  it('saudara tidak memuat diri sendiri dan tidak ganda; orang tanpa relasi → kosong', () => {
    const e = [P('1', 'A', 'x'), P('2', 'B', 'x'), P('3', 'A', 'y'), P('4', 'B', 'y')]
    expect(deriveFamily('x', e).siblings).toEqual(['y'])
    expect(deriveFamily('z', e)).toEqual({
      parents: [],
      children: [],
      spouses: [],
      siblings: [],
      grandparents: [],
      grandchildren: [],
    })
  })
})

describe('wouldCycle', () => {
  it('diri sendiri dan keturunan tidak boleh jadi orang tua; kerabat lain boleh', () => {
    expect(wouldCycle('me', 'me', edges)).toBe(true)
    expect(wouldCycle('gc', 'G', edges)).toBe(true)
    expect(wouldCycle('kid', 'F', edges)).toBe(true)
    expect(wouldCycle('G', 'gc', edges)).toBe(false)
    expect(wouldCycle('sib', 'me', edges)).toBe(false)
  })
  it('tahan terhadap data berlingkar yang sudah ada', () => {
    expect(wouldCycle('x', 'a', [P('1', 'a', 'b'), P('2', 'b', 'a')])).toBe(false)
  })
})

describe('relationFromForm / toEdgeRow', () => {
  it('orang tua: lawan adalah a; anak: orang ini adalah a', () => {
    const p = relationFromForm(fd({ kind: 'parent', other: U1, subtype: 'angkat' }))
    expect(p.success && toEdgeRow(U2, p.data)).toEqual({
      a: U1,
      b: U2,
      type: 'parent_of',
      subtype: 'angkat',
      marriedOn: null,
    })
    const c = relationFromForm(fd({ kind: 'child', other: U1, subtype: 'kandung' }))
    expect(c.success && toEdgeRow(U2, c.data)).toMatchObject({ a: U2, b: U1 })
  })
  it('pasangan: urutan a<b ditetapkan, tanggal nikah opsional', () => {
    const s = relationFromForm(
      fd({ kind: 'spouse', other: U1, subtype: 'menikah', marriedOn: '2000-02-03' }),
    )
    expect(s.success && toEdgeRow(U2, s.data)).toEqual({
      a: U1,
      b: U2,
      type: 'spouse_of',
      subtype: 'menikah',
      marriedOn: '2000-02-03',
    })
    const t = relationFromForm(fd({ kind: 'spouse', other: U2, subtype: 'cerai', marriedOn: '' }))
    expect(t.success && toEdgeRow(U1, t.data)).toMatchObject({
      a: U1,
      b: U2,
      subtype: 'cerai',
      marriedOn: null,
    })
  })
  it('menolak jenis/subtipe/uuid/tanggal yang salah, dan subtipe yang tidak cocok jenisnya', () => {
    expect(relationFromForm(fd({ kind: 'sepupu', other: U1, subtype: 'kandung' })).success).toBe(
      false,
    )
    expect(relationFromForm(fd({ kind: 'parent', other: 'x', subtype: 'kandung' })).success).toBe(
      false,
    )
    expect(relationFromForm(fd({ kind: 'parent', other: U1, subtype: 'menikah' })).success).toBe(
      false,
    )
    expect(relationFromForm(fd({ kind: 'spouse', other: U1, subtype: 'kandung' })).success).toBe(
      false,
    )
    expect(
      relationFromForm(fd({ kind: 'spouse', other: U1, subtype: 'menikah', marriedOn: 'kemarin' }))
        .success,
    ).toBe(false)
  })
})

describe('consentProblem', () => {
  const now = new Date('2026-12-17T00:00:00Z')
  const child = { birthDay: 1, birthMonth: 1, birthYear: 2015 }
  const adult = { birthDay: 1, birthMonth: 1, birthYear: 1980 }
  it('anak wajib wali yang tertaut', () => {
    expect(consentProblem(child, null, [U1], now)).toBe('wali_wajib')
    expect(consentProblem(child, U2, [U1], now)).toBe('bukan_wali')
    expect(consentProblem(child, U1, [U1], now)).toBeNull()
  })
  it('dewasa menyetujui sendiri; tahun lahir tak diketahui dianggap dewasa', () => {
    expect(consentProblem(adult, null, [], now)).toBeNull()
    expect(consentProblem(adult, U1, [U1], now)).toBe('dewasa_sendiri')
    expect(
      consentProblem({ birthDay: null, birthMonth: null, birthYear: null }, null, [], now),
    ).toBeNull()
  })
})
