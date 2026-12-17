import { describe, expect, it } from 'vitest'
import { bulletinTextSchema } from './schema'
import { prayerFromForm } from './schema'

const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const ok = { body: 'Doakan ibu saya', name: '', wa: '', consent: 'on' }

describe('prayerFromForm', () => {
  it('nama kosong → null (tanpa nama); WA dinormalkan; izin warta opsional', () => {
    const r = prayerFromForm(form({ ...ok, wa: '0812-3456-7890', shareInBulletin: 'on' }))
    expect(r.success && r.data).toMatchObject({
      name: null,
      wa: '6281234567890',
      shareInBulletin: true,
    })
    const s = prayerFromForm(form({ ...ok, name: ' Ani ' }))
    expect(s.success && s.data).toMatchObject({ name: 'Ani', shareInBulletin: false })
  })
  it('menolak: tanpa persetujuan, isi kosong/kepanjangan, WA tak sah, nama kepanjangan', () => {
    for (const bad of [
      { consent: '' },
      { body: '   ' },
      { body: 'x'.repeat(1001) },
      { wa: '123' },
      { name: 'x'.repeat(61) },
    ])
      expect(prayerFromForm(form({ ...ok, ...bad })).success).toBe(false)
  })
})

describe('bulletinTextSchema', () => {
  it('kosong → null; teks biasa lolos; terlalu panjang atau memuat nomor ditolak', () => {
    expect(bulletinTextSchema.parse('  ')).toBeNull()
    expect(bulletinTextSchema.parse(' Kesembuhan seorang jemaat ')).toBe(
      'Kesembuhan seorang jemaat',
    )
    expect(bulletinTextSchema.safeParse('x'.repeat(161)).success).toBe(false)
    expect(bulletinTextSchema.safeParse('hubungi 0812 3456 7890').success).toBe(false)
  })
})
