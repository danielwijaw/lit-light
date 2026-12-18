import { describe, expect, it } from 'vitest'
import { filterFromQuery, filterKomsel, komselFromForm, type Komsel } from './schema'

const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const ok = {
  name: ' Komsel A ',
  dayOfWeek: '5',
  startTime: '19:00',
  area: 'Kelurahan X',
  description: '',
  leaderNickname: '',
  status: 'aktif',
}

describe('komselFromForm', () => {
  it('menerima isian valid dan memangkas spasi', () => {
    const r = komselFromForm(form(ok))
    expect(r.success && r.data).toMatchObject({ name: 'Komsel A', dayOfWeek: 5 })
  })
  it('menolak nama/wilayah kosong, hari/jam/status tidak valid, dan teks terlalu panjang', () => {
    for (const bad of [
      { name: ' ' },
      { area: '' },
      { dayOfWeek: '7' },
      { startTime: '25:00' },
      { status: 'rahasia' },
      { description: 'x'.repeat(301) },
    ])
      expect(komselFromForm(form({ ...ok, ...bad })).success).toBe(false)
  })
  it('tidak punya kolom alamat atau kontak pribadi', () => {
    const r = komselFromForm(form({ ...ok, address: 'Jl. Rumah 1', leaderWa: '0812' }))
    expect(r.success && Object.keys(r.data)).not.toEqual(
      expect.arrayContaining(['address', 'leaderWa']),
    )
  })
})

const k = (o: Partial<Komsel>): Komsel => ({
  id: 'i',
  branchId: 'b1',
  branchName: 'Pusat',
  name: 'K',
  dayOfWeek: 5,
  startTime: '19:00',
  area: 'Perumahan Indah',
  description: '',
  leaderNickname: '',
  status: 'aktif',
  ...o,
})

describe('filterKomsel', () => {
  const all = [
    k({ id: '1' }),
    k({ id: '2', dayOfWeek: 3, branchId: 'b2', area: 'Kelurahan Timur' }),
  ]
  it('tanpa saringan → semua; saring wilayah (tanpa huruf besar), hari, cabang', () => {
    expect(filterKomsel(all, {})).toHaveLength(2)
    expect(filterKomsel(all, { area: ' indah ' }).map((x) => x.id)).toEqual(['1'])
    expect(filterKomsel(all, { day: 3 }).map((x) => x.id)).toEqual(['2'])
    expect(filterKomsel(all, { day: 0 })).toHaveLength(0)
    expect(filterKomsel(all, { branchId: 'b2' }).map((x) => x.id)).toEqual(['2'])
  })
})

describe('filterFromQuery', () => {
  it('mengabaikan nilai tidak valid', () => {
    expect(filterFromQuery({ cabang: 'bukan-uuid', hari: '9', wilayah: '' })).toEqual({
      branchId: undefined,
      area: undefined,
      day: undefined,
    })
  })
  it('membaca nilai valid dan memotong wilayah panjang', () => {
    const id = '00000000-0000-4000-8000-0000000000b1'
    const f = filterFromQuery({ cabang: id, hari: '0', wilayah: 'x'.repeat(200) })
    expect(f.branchId).toBe(id)
    expect(f.day).toBe(0)
    expect(f.area).toHaveLength(100)
  })
})
