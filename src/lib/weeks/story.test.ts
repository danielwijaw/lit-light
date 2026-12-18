import { describe, expect, it } from 'vitest'
import { DEMO_WEEK } from '@/lib/mock/fixtures'
import { weekContentSchema } from './content'
import { paginate, storySections } from './story'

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
