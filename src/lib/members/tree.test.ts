import { describe, expect, it } from 'vitest'
import type { FamilyView } from '@/lib/data/family'
import { treeRows } from './tree'

const k = (personId: string, fullName: string, subtype = 'kandung') => ({
  personId,
  fullName,
  edgeId: 'e' + personId,
  subtype,
})
const empty: FamilyView = {
  parents: [],
  children: [],
  spouses: [],
  siblings: [],
  grandparents: [],
  grandchildren: [],
}
const me = { id: 'me', fullName: 'Saya' }

describe('treeRows', () => {
  it('tanpa keluarga: hanya baris jemaat sendiri', () => {
    expect(treeRows(me, empty)).toEqual([
      {
        key: 'saya',
        label: 'Generasi ini',
        people: [{ id: 'me', name: 'Saya', note: 'jemaat ini', self: true }],
      },
    ])
  })

  it('tiga generasi berurutan; saudara, diri, pasangan satu baris; catatan jenis hubungan', () => {
    const rows = treeRows(me, {
      grandparents: [{ personId: 'g', fullName: 'Kakek' }],
      parents: [k('p1', 'Ayah'), k('p2', 'Ibu Tiri', 'tiri')],
      siblings: [{ personId: 's', fullName: 'Adik' }],
      spouses: [k('sp', 'Pasangan', 'cerai')],
      children: [k('c', 'Anak', 'angkat')],
      grandchildren: [{ personId: 'gc', fullName: 'Cucu' }],
    })
    expect(rows.map((r) => r.key)).toEqual(['kakek', 'ortu', 'saya', 'anak', 'cucu'])
    expect(rows[1].people.map((p) => p.note)).toEqual(['orang tua', 'orang tua (tiri)'])
    expect(rows[2].people.map((p) => [p.name, p.note])).toEqual([
      ['Adik', 'saudara'],
      ['Saya', 'jemaat ini'],
      ['Pasangan', 'pasangan (cerai)'],
    ])
    expect(rows[2].people[1].self).toBe(true)
    expect(rows[3].people[0].note).toBe('anak (angkat)')
    expect(rows[0].people[0].note).toBe('')
  })
})
