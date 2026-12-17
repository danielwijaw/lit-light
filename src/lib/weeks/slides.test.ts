import { describe, expect, it } from 'vitest'
import { DEMO_WEEK } from '@/lib/mock/fixtures'
import { weekContentSchema } from './content'
import { buildSlides, storySlides, keyDirection, stepIndex } from './slides'

describe('buildSlides', () => {
  it('slide petugas hanya bila ada petugas berizin, sebelum pengumuman', () => {
    const week = weekContentSchema.parse({ ...DEMO_WEEK, liturgicalName: 'Minggu Adven IV' })
    const slides = buildSlides('G', '2026-12-14', week, [
      { roleName: 'Singer', names: ['Budi S.'] },
    ])
    const i = slides.findIndex((s) => s.kicker === 'Petugas')
    expect(slides[i].lines).toEqual(['Singer: Budi S.'])
    expect(slides[i + 1]?.kicker).not.toBe('Petugas')
    expect(buildSlides('G', '2026-12-14', week).some((s) => s.kicker === 'Petugas')).toBe(false)
  })
  it('judul, satu slide per ibadah, satu per pengumuman', () => {
    const week = weekContentSchema.parse({ ...DEMO_WEEK, liturgicalName: 'Minggu Adven IV' })
    const slides = buildSlides('Gereja Contoh', '2026-12-14', week)
    expect(slides).toHaveLength(1 + 2 + 2)
    expect(slides[0]).toEqual({
      kicker: 'Gereja Contoh',
      title: 'Minggu, 20 Desember 2026',
      lines: ['Minggu Adven IV'],
    })
    expect(slides[1].kicker).toBe('Pukul 07.00')
    expect(slides[1].lines).toContain('Lagu: Terang Dunia, Kudus Kudus Kudus')
    expect(slides[3].kicker).toBe('Pengumuman')
    expect(slides[4].kicker).toBe('Sukacita')
  })
  it('tanpa nama minggu/tema/lagu → baris kosong dibuang; dukacita berlabel', () => {
    const week = weekContentSchema.parse({
      services: [{ label: 'Raya', time: '09:30', theme: '', scriptureRef: '', preacher: '' }],
      announcements: [{ kind: 'dukacita', text: 'Turut berduka.' }],
    })
    const slides = buildSlides('G', '2026-12-14', week)
    expect(slides[0].lines).toEqual([])
    expect(slides[1].lines).toEqual([])
    expect(slides[2].kicker).toBe('Dukacita')
  })
})

describe('stepIndex', () => {
  it('berputar di kedua arah', () => {
    expect(stepIndex(0, 3, 1)).toBe(1)
    expect(stepIndex(2, 3, 1)).toBe(0)
    expect(stepIndex(0, 3, -1)).toBe(2)
    expect(stepIndex(0, 1, 1)).toBe(0)
  })
})

describe('keyDirection', () => {
  it('panah kanan/spasi maju, kiri mundur, lainnya diabaikan', () => {
    expect(keyDirection('ArrowRight')).toBe(1)
    expect(keyDirection(' ')).toBe(1)
    expect(keyDirection('ArrowLeft')).toBe(-1)
    expect(keyDirection('a')).toBeNull()
  })
})

describe('storySlides', () => {
  const week = weekContentSchema.parse({ ...DEMO_WEEK, liturgicalName: 'Adven IV' })
  it('menambah pokok doa dan ulang tahun setelah slide tayang; kosong → sama dengan tayang', () => {
    const base = buildSlides('G', '2026-12-14', week)
    expect(storySlides('G', '2026-12-14', week)).toEqual(base)
    const s = storySlides('G', '2026-12-14', week, {
      prayers: ['Kesembuhan seorang jemaat'],
      birthdays: [{ date: '2026-12-16', names: ['Andi C.', 'Siti'] }],
    })
    expect(s.length).toBe(base.length + 2)
    expect(s.at(-2)).toMatchObject({ title: 'Pokok doa', lines: ['Kesembuhan seorang jemaat'] })
    expect(s.at(-1)).toMatchObject({
      title: 'Ulang tahun minggu ini',
      lines: ['Rabu, 16 Desember: Andi C., Siti'],
    })
  })
})
