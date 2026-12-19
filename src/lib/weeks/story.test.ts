import { describe, expect, it } from 'vitest'
import { DEMO_WEEK } from '@/lib/mock/fixtures'
import { weekContentSchema } from './content'
import { manualStoryPages, paginate, storyPages, storyPhotoSize, storySections } from './story'

const week = weekContentSchema.parse(DEMO_WEEK)

describe('storySections', () => {
  it('kartu kosong dilewati; hanya ibadah + pengumuman tanpa tambahan', () => {
    const titles = storySections(week).map((s) => s.title)
    expect(titles).toEqual(['Ibadah minggu ini', 'Pengumuman'])
    expect(storySections({ ...week, services: [], announcements: [] })).toEqual([])
  })
  it('petugas, ulang tahun (kartu gelap + catatan), pokok doa, awalan sukacita/dukacita', () => {
    const s = storySections(
      {
        ...week,
        announcements: [
          { kind: 'sukacita', text: 'Lahir bayi' },
          { kind: 'dukacita', text: 'Berduka' },
          { kind: 'umum', text: 'Latihan' },
        ],
      },
      {
        roster: [{ roleName: 'Singer', names: ['Budi', 'Sari'] }],
        birthdays: [{ date: '2026-12-21', names: ['Ibu A'] }],
        prayers: ['Kesembuhan'],
      },
    )
    expect(s.map((x) => x.title)).toEqual([
      'Ibadah minggu ini',
      'Penata layanan',
      'Selamat ulang tahun',
      'Pengumuman',
      'Pokok doa',
    ])
    expect(s[1].rows).toEqual([{ a: 'Singer', b: 'Budi, Sari' }])
    expect(s[2]).toMatchObject({ tone: 'dark', rows: [{ a: '21 Des', b: 'Ibu A' }] })
    expect(s[2].note).toContain('setuju')
    expect(s[3].rows.map((r) => r.a)).toEqual([
      'Sukacita: Lahir bayi',
      'Dukacita: Berduka',
      'Latihan',
    ])
  })
  it('ibadah tanpa tema/ayat/pembicara tidak punya baris kedua', () => {
    const s = storySections({
      ...week,
      services: [
        {
          label: 'Raya',
          time: '09:30',
          theme: '',
          scriptureRef: '',
          preacher: '',
          songs: [],
          livestreamUrl: '',
        },
      ],
    })
    expect(s[0].rows).toEqual([{ a: '09.30 · Raya', b: undefined }])
  })
})

describe('paginate', () => {
  const sec = (n: number) => ({
    layout: 'list' as const,
    tone: 'light' as const,
    title: 'T',
    rows: Array.from({ length: n }, (_, i) => ({ a: String(i) })),
  })
  it('menggabungkan kartu kecil, memecah bila melebihi batas, kartu besar sendirian', () => {
    expect(paginate([])).toEqual([])
    expect(paginate([sec(3), sec(3)])).toHaveLength(1)
    expect(paginate([sec(8), sec(8)])).toHaveLength(2)
    const pages = paginate([sec(30), sec(2)])
    expect(pages.map((p) => p.sections.length)).toEqual([1, 1])
  })
})

describe('halaman manual sebagai story (12a)', () => {
  const img = {
    mediaId: '11111111-1111-4111-8111-111111111111',
    width: 1600,
    height: 1200,
    alt: 'Foto',
  }
  it('satu halaman manual pendek = satu halaman story; foto dibawa, alt tidak', () => {
    const [p] = manualStoryPages([{ title: 'Renungan', body: 'Singkat.', image: img }])
    expect(p).toEqual({
      sections: [],
      manual: {
        title: 'Renungan',
        body: 'Singkat.',
        image: { mediaId: img.mediaId, width: 1600, height: 1200 },
      },
    })
    expect(manualStoryPages([{ title: 'T', body: '', image: img }])[0]!.manual!.body).toBe('')
  })
  it('teks panjang dilanjutkan di halaman berikutnya tanpa kehilangan kata; foto hanya di halaman pertama', () => {
    const body = Array.from({ length: 400 }, (_, i) => `kata${i}`).join(' ')
    const pages = manualStoryPages([{ title: 'Renungan', body, image: img }])
    expect(pages.length).toBeGreaterThan(2)
    expect(pages[0]!.manual!.image).not.toBeNull()
    expect(pages.slice(1).every((p) => p.manual!.image === null)).toBe(true)
    expect(pages.slice(1).every((p) => p.manual!.title === 'Renungan (lanjutan)')).toBe(true)
    expect(pages[0]!.manual!.body.length).toBeLessThanOrEqual(450)
    expect(pages.map((p) => p.manual!.body).join(' ')).toBe(body)
  })
  it('tanpa foto batasnya lebih longgar; kata tanpa spasi dipotong paksa', () => {
    const plain = manualStoryPages([{ title: 'T', body: 'a '.repeat(500).trim(), image: null }])
    expect(plain[0]!.manual!.body.length).toBeGreaterThan(450)
    const solid = manualStoryPages([{ title: 'T', body: 'x'.repeat(2500), image: null }])
    expect(solid.map((p) => p.manual!.body.length)).toEqual([1100, 1100, 300])
  })
  it('storyPages: kartu otomatis dulu, lalu manual; tanpa manual sama dengan sebelumnya', () => {
    expect(storyPages(week)).toEqual(paginate(storySections(week)))
    const all = storyPages({ ...week, manualPages: [{ title: 'M', body: 'isi', image: null }] })
    expect(all.at(-1)!.manual!.title).toBe('M')
    expect(all.length).toBe(paginate(storySections(week)).length + 1)
  })
  it('ukuran foto: lebar kartu, proporsi asli, tinggi dibatasi', () => {
    expect(storyPhotoSize({ width: 1600, height: 1200 })).toEqual({ width: 824, height: 618 })
    expect(storyPhotoSize({ width: 1000, height: 3000 })).toEqual({ width: 824, height: 760 })
  })
})
