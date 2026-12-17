import { describe, expect, it } from 'vitest'
import { sermonInputSchema } from './schema'

const ok = {
  title: 'Judul',
  preachedOn: '2026-12-13',
  preacher: 'Pdt. A',
  verseRef: 'Yoh 1:5',
  videoUrl: 'https://youtu.be/abc',
  summary: 'Ringkasan',
  status: 'terbit',
}

describe('sermonInputSchema', () => {
  it('menerima isian sah; video boleh kosong', () => {
    expect(sermonInputSchema.safeParse(ok).success).toBe(true)
    expect(sermonInputSchema.safeParse({ ...ok, videoUrl: '' }).success).toBe(true)
  })
  it('menolak: video bukan https, bukan url, tanggal tak ada, judul kosong, teks kepanjangan', () => {
    for (const bad of [
      { videoUrl: 'http://youtu.be/abc' },
      { videoUrl: 'javascript:alert(1)' },
      { videoUrl: 'bukan url' },
      { videoUrl: `https://x.id/${'a'.repeat(300)}` },
      { preachedOn: '2026-02-30' },
      { title: '  ' },
      { summary: 'x'.repeat(801) },
      { status: 'publik' },
    ])
      expect(sermonInputSchema.safeParse({ ...ok, ...bad }).success).toBe(false)
  })
})
