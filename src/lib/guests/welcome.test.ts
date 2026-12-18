import { describe, expect, it } from 'vitest'
import { DEFAULT_WELCOME, welcomeFromForm, welcomeSchema, WELCOME_FIELDS } from './welcome'

const ID = '11111111-1111-4111-8111-111111111111'
const photo = { mediaId: ID, width: 800, height: 600, alt: 'Penyambut' }
const fd = (o: Record<string, string> = {}) => {
  const f = new FormData()
  for (const [k, v] of Object.entries({
    ...Object.fromEntries(WELCOME_FIELDS.map(([k]) => [k, `isi ${k}`])),
    waContact: '0812 3456 7890',
    ...o,
  }))
    f.set(k, v)
  return f
}

describe('welcomeSchema', () => {
  it('isian lama tanpa foto tetap valid (photo = null)', () => {
    const old: Record<string, unknown> = { ...DEFAULT_WELCOME }
    delete old.photo
    expect(welcomeSchema.parse(old).photo).toBeNull()
  })
  it('foto butuh uuid, ukuran wajar, dan deskripsi', () => {
    const w = (p: unknown) => welcomeSchema.safeParse({ ...DEFAULT_WELCOME, photo: p }).success
    expect(w(photo)).toBe(true)
    expect(w({ ...photo, alt: '' })).toBe(false)
    expect(w({ ...photo, mediaId: '../x' })).toBe(false)
    expect(w({ ...photo, width: 5000 })).toBe(false)
  })
})

describe('welcomeFromForm', () => {
  it('semua kolom terbaca; nomor WA dinormalkan ke 628…', () => {
    const r = welcomeFromForm(fd(), photo)
    expect(r).toEqual({
      ok: true,
      data: expect.objectContaining({ dress: 'isi dress', waContact: '6281234567890', photo }),
    })
  })
  it('kosong boleh (jawaban disembunyikan); tanpa foto → null; tanpa nomor → kosong', () => {
    const r = welcomeFromForm(fd({ dress: '', waContact: '' }), null)
    expect(r).toEqual({
      ok: true,
      data: expect.objectContaining({ dress: '', waContact: '', photo: null }),
    })
  })
  it('ditolak: nomor bukan WA, teks terlalu panjang, foto tanpa deskripsi', () => {
    expect(welcomeFromForm(fd({ waContact: '12345' }), null)).toEqual({ ok: false })
    expect(welcomeFromForm(fd({ style: 'x'.repeat(301) }), null)).toEqual({ ok: false })
    expect(welcomeFromForm(fd(), { ...photo, alt: '' })).toEqual({ ok: false })
  })
  it('nilai berkas di kolom teks diabaikan', () => {
    const f = fd()
    f.set('dress', new File(['x'], 'x.txt'))
    expect(welcomeFromForm(f, null)).toEqual({
      ok: true,
      data: expect.objectContaining({ dress: '' }),
    })
  })
})
