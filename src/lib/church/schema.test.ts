import { describe, expect, it } from 'vitest'
import { churchProfileFromForm } from './schema'

const base = {
  name: ' GKI Contoh ',
  tagline: '',
  city: 'Bogor',
  address: 'Jl. Contoh 1',
  officeHours: '',
  officeWa: '0812 3456 7890',
  greeterName: '',
  theme: 'laut',
  textScale: 'besar',
}
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}

describe('churchProfileFromForm', () => {
  it('memangkas spasi dan menormalkan nomor WA ke 628…', () => {
    const r = churchProfileFromForm(form(base))
    expect(r.success && r.data).toMatchObject({ name: 'GKI Contoh', officeWa: '6281234567890' })
  })
  it('field kosong/tidak dikirim boleh (kecuali nama); WA kosong tetap kosong', () => {
    const r = churchProfileFromForm(form({ name: 'G', theme: 'pelita' }))
    expect(r.success && r.data.officeWa).toBe('')
  })
  it('menolak nama kosong, WA tidak valid, tema tak dikenal, dan teks terlalu panjang', () => {
    expect(churchProfileFromForm(form({ ...base, name: ' ' })).success).toBe(false)
    expect(churchProfileFromForm(form({ ...base, officeWa: '12345' })).success).toBe(false)
    expect(churchProfileFromForm(form({ ...base, theme: 'ungu' })).success).toBe(false)
    expect(churchProfileFromForm(form({ ...base, address: 'x'.repeat(301) })).success).toBe(false)
  })
})
