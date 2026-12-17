import { describe, expect, it } from 'vitest'
import { consolidate } from './consolidate'
import type { MonthReport } from './report'

const rep = (
  o: Partial<MonthReport> & { masukCat?: [string, number][]; keluarCat?: [string, number][] },
): MonthReport => ({
  opening: o.opening ?? 0,
  closing: o.closing ?? 0,
  masuk: o.masuk ?? 0,
  keluar: o.keluar ?? 0,
  byCategory: {
    masuk: (o.masukCat ?? []).map(([name, total]) => ({ categoryId: name, name, total })),
    keluar: (o.keluarCat ?? []).map(([name, total]) => ({ categoryId: name, name, total })),
  },
})

describe('konsolidasi cabang', () => {
  it('menjumlah total dan menyatukan kategori bernama sama (tanpa beda huruf), urut terbesar', () => {
    const c = consolidate([
      {
        branchId: 'a',
        name: 'A',
        closed: true,
        report: rep({
          opening: 100,
          closing: 150,
          masuk: 80,
          keluar: 30,
          masukCat: [['Persembahan', 80]],
          keluarCat: [['Listrik', 30]],
        }),
      },
      {
        branchId: 'b',
        name: 'B',
        closed: false,
        report: rep({
          opening: 10,
          closing: 5,
          masuk: 20,
          keluar: 25,
          masukCat: [['persembahan ', 20]],
          keluarCat: [
            ['Gaji', 20],
            ['Listrik', 5],
          ],
        }),
      },
    ])
    expect(c).toMatchObject({ opening: 110, closing: 155, masuk: 100, keluar: 55 })
    expect(c.byCategory.masuk).toEqual([{ name: 'Persembahan', total: 100 }])
    expect(c.byCategory.keluar).toEqual([
      { name: 'Listrik', total: 35 },
      { name: 'Gaji', total: 20 },
    ])
  })
  it('tanpa cabang: nol', () => {
    expect(consolidate([])).toEqual({
      opening: 0,
      closing: 0,
      masuk: 0,
      keluar: 0,
      byCategory: { masuk: [], keluar: [] },
    })
  })
})
