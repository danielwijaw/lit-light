import { describe, expect, it } from 'vitest'
import { devotionalInputSchema, devotionalWhatsappText, isScheduled } from './schema'
import { pickIndonesianVoice, speechText } from './speech'

const ok = {
  title: 'Judul',
  publishOn: '2026-12-17',
  verseRef: 'Mzm 23:1',
  verseQuote: 'Kutipan',
  verseAttribution: 'TB',
  body: 'Isi',
  author: 'Penulis',
  status: 'terbit',
  scope: 'branch',
}

describe('devotionalInputSchema', () => {
  it('menerima isian sah dan memangkas spasi', () => {
    const r = devotionalInputSchema.parse({ ...ok, title: '  Judul  ' })
    expect(r.title).toBe('Judul')
  })
  it('menolak judul kosong, tanggal tak ada, status/cakupan asing, teks terlalu panjang', () => {
    for (const bad of [
      { title: '   ' },
      { publishOn: '2026-02-30' },
      { publishOn: '17-12-2026' },
      { status: 'publik' },
      { scope: 'semua' },
      { verseQuote: 'x'.repeat(301) },
      { body: 'x'.repeat(6001) },
    ])
      expect(devotionalInputSchema.safeParse({ ...ok, ...bad }).success).toBe(false)
  })
})

describe('isScheduled & teks WhatsApp', () => {
  it('terjadwal hanya bila terbit dan tanggal di depan', () => {
    expect(isScheduled({ status: 'terbit', publishOn: '2026-12-18' }, '2026-12-17')).toBe(true)
    expect(isScheduled({ status: 'terbit', publishOn: '2026-12-17' }, '2026-12-17')).toBe(false)
    expect(isScheduled({ status: 'draf', publishOn: '2026-12-18' }, '2026-12-17')).toBe(false)
  })
  it('teks WA: judul tebal, ayat bila ada, tautan di akhir', () => {
    const d = { title: 'T', verseRef: 'Mzm 23:1', verseQuote: 'Q' }
    expect(devotionalWhatsappText('Gereja', d, 'https://x/r/1')).toBe(
      '*T*\nGereja\n\nMzm 23:1 — "Q"\n\nhttps://x/r/1',
    )
    expect(devotionalWhatsappText('G', { ...d, verseQuote: '' }, 'u')).toContain(
      '\n\nMzm 23:1\n\nu',
    )
    expect(devotionalWhatsappText('G', { title: 'T', verseRef: '', verseQuote: '' }, 'u')).toBe(
      '*T*\nG\n\nu',
    )
  })
})

describe('speech', () => {
  it('memilih suara Indonesia (id-ID, id_ID, id) atau null', () => {
    expect(pickIndonesianVoice([{ lang: 'en-US' }, { lang: 'id_ID' }])).toEqual({ lang: 'id_ID' })
    expect(pickIndonesianVoice([{ lang: 'ID' }])).toEqual({ lang: 'ID' })
    expect(pickIndonesianVoice([{ lang: 'en-US' }])).toBeNull()
  })
  it('teks bacaan: judul, ayat, isi, penulis; bagian kosong dilewati', () => {
    expect(speechText({ title: 'T', verseRef: 'R', verseQuote: 'Q', body: 'B', author: 'A' })).toBe(
      'T\n\nR. Q\n\nB\n\nOleh A.',
    )
    expect(speechText({ title: 'T', verseRef: '', verseQuote: '', body: '', author: '' })).toBe('T')
    expect(
      speechText({
        title: 'T',
        verseRef: '',
        verseQuote: '',
        body: '',
        author: '',
        prayer: 'Amin',
      }),
    ).toBe('T\n\nDoa hari ini. Amin')
  })
})
