import { describe, expect, it } from 'vitest'
import { branchFromForm, branchMapsUrl } from './schema'

const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}

describe('cabang', () => {
  it('skema: nama wajib; tautan peta kosong atau https', () => {
    expect(branchFromForm(form({ name: ' Timur ', address: '', mapsUrl: '' }))).toMatchObject({
      success: true,
      data: { name: 'Timur', address: '', mapsUrl: '' },
    })
    expect(branchFromForm(form({})).success).toBe(false)
    expect(branchFromForm(form({ name: 'A', mapsUrl: 'http://x.id/m' })).success).toBe(false)
    expect(branchFromForm(form({ name: 'A', mapsUrl: 'https://maps.app.goo.gl/x' })).success).toBe(
      true,
    )
  })
  it('tautan peta: buatan pengurus menang; jika tidak dari alamat, lalu dari nama', () => {
    expect(branchMapsUrl({ name: 'A', address: 'Jl. B', mapsUrl: 'https://m.app/x' })).toBe(
      'https://m.app/x',
    )
    expect(branchMapsUrl({ name: 'A', address: 'Jl. B 1', mapsUrl: '' })).toBe(
      'https://www.google.com/maps/search/?api=1&query=Jl.%20B%201',
    )
    expect(branchMapsUrl({ name: 'Cabang A', address: '', mapsUrl: '' })).toContain(
      'query=Cabang%20A',
    )
  })
})
