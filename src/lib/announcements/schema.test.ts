import { describe, expect, it } from 'vitest'
import { announcementInputSchema, isExpired, isUpcoming } from './schema'

const ok = {
  kind: 'umum',
  title: 'Judul',
  body: 'Isi',
  startsOn: '2026-12-17',
  endsOn: '2026-12-24',
  status: 'terbit',
  scope: 'branch',
}

describe('announcementInputSchema', () => {
  it('menerima isian sah; centang izin keluarga dibaca dari "on"', () => {
    expect(announcementInputSchema.parse({ ...ok, title: '  Judul ' }).title).toBe('Judul')
    const r = announcementInputSchema.parse({ ...ok, kind: 'dukacita', familyConsent: 'on' })
    expect(r.familyConsent).toBe(true)
    expect(announcementInputSchema.parse(ok).familyConsent).toBe(false)
  })
  it('sukacita/dukacita terbit tanpa izin keluarga ditolak; draf boleh; umum tak perlu', () => {
    for (const kind of ['sukacita', 'dukacita'])
      expect(announcementInputSchema.safeParse({ ...ok, kind }).success).toBe(false)
    expect(
      announcementInputSchema.safeParse({ ...ok, kind: 'dukacita', status: 'draf' }).success,
    ).toBe(true)
    expect(announcementInputSchema.safeParse({ ...ok, kind: 'umum' }).success).toBe(true)
  })
  it('menolak: periode terbalik, tanggal tak ada, judul kosong, teks kepanjangan, jenis asing', () => {
    for (const bad of [
      { endsOn: '2026-12-01' },
      { startsOn: '2026-02-30' },
      { title: '  ' },
      { body: 'x'.repeat(601) },
      { kind: 'gosip' },
      { scope: 'semua' },
    ])
      expect(announcementInputSchema.safeParse({ ...ok, ...bad }).success).toBe(false)
  })
  it('upcoming & expired hanya untuk yang terbit', () => {
    expect(isUpcoming({ status: 'terbit', startsOn: '2026-12-18' }, '2026-12-17')).toBe(true)
    expect(isUpcoming({ status: 'draf', startsOn: '2026-12-18' }, '2026-12-17')).toBe(false)
    expect(isExpired({ status: 'terbit', endsOn: '2026-12-16' }, '2026-12-17')).toBe(true)
    expect(isExpired({ status: 'terbit', endsOn: '2026-12-17' }, '2026-12-17')).toBe(false)
  })
})
