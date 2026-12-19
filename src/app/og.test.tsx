import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/server', () => ({ connection: async () => {} }))
const getChurchProfile = vi.fn()
vi.mock('@/lib/data/church', () => ({ getChurchProfile: () => getChurchProfile() }))
const getPublishedDevotional = vi.fn()
vi.mock('@/lib/data/devotionals', () => ({
  getPublishedDevotional: (...a: unknown[]) => getPublishedDevotional(...a),
}))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
const photoDataUri = vi.fn()
vi.mock('@/lib/media/photo', () => ({ photoDataUri: (...a: unknown[]) => photoDataUri(...a) }))
const ogCard = vi.fn()
vi.mock('@/lib/weeks/image', () => ({
  OG_SIZE: { width: 1200, height: 630 },
  ogCard: (...a: unknown[]) => ogCard(...a),
}))

import Home from './opengraph-image'
import Renungan from './renungan/[id]/opengraph-image'

const ID = '123e4567-e89b-12d3-a456-426614174000'
const run = (id: string) => Renungan({ params: Promise.resolve({ id }) })

beforeEach(() => {
  getChurchProfile
    .mockReset()
    .mockResolvedValue({ name: 'Gereja Uji', city: 'Bandung', tagline: 'Rumah bersama' })
  getPublishedDevotional.mockReset()
  photoDataUri.mockReset()
  ogCard.mockReset().mockReturnValue(new Response('og'))
})

describe('kartu OG beranda', () => {
  it('memakai nama, kota, dan semboyan gereja', async () => {
    await Home()
    expect(ogCard).toHaveBeenCalledWith('Gereja Uji', 'Bandung', 'Rumah bersama')
  })
  it('kota kosong → sapaan; profil belum ada → kartu umum', async () => {
    getChurchProfile.mockResolvedValue({ name: 'G', city: '', tagline: '' })
    await Home()
    expect(ogCard).toHaveBeenLastCalledWith('G', 'Selamat datang', '')
    getChurchProfile.mockResolvedValue(null)
    await Home()
    expect(ogCard).toHaveBeenLastCalledWith('Lit Light', 'Pelita kecil untuk gereja kecil')
  })
})

describe('kartu OG renungan', () => {
  it('renungan terbit → judul + ayat', async () => {
    getPublishedDevotional.mockResolvedValue({ title: 'Terang', verseRef: 'Yoh 1:5' })
    await run(ID)
    expect(getPublishedDevotional).toHaveBeenCalledWith(
      ID,
      'b1',
      expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
    )
    expect(ogCard).toHaveBeenCalledWith('Terang', 'Gereja Uji', 'Yoh 1:5', undefined)
    expect(photoDataUri).not.toHaveBeenCalled()
  })
  it('dengan foto → foto jadi latar (seukuran kartu); foto tak bisa dimuat → kartu polos', async () => {
    getPublishedDevotional.mockResolvedValue({
      title: 'Terang',
      verseRef: 'Yoh 1:5',
      image: { mediaId: 'm1', width: 800, height: 600, alt: 'x' },
    })
    photoDataUri.mockResolvedValue('data:image/jpeg;base64,AA==')
    await run(ID)
    expect(photoDataUri).toHaveBeenCalledWith('m1', { width: 1200, height: 630 })
    expect(ogCard).toHaveBeenLastCalledWith(
      'Terang',
      'Gereja Uji',
      'Yoh 1:5',
      'data:image/jpeg;base64,AA==',
    )
    photoDataUri.mockResolvedValue(null)
    await run(ID)
    expect(ogCard).toHaveBeenLastCalledWith('Terang', 'Gereja Uji', 'Yoh 1:5', undefined)
  })
  it('draf/tak ada → kartu umum tanpa judul; id rusak tak menyentuh data; tanpa profil → Lit Light', async () => {
    getPublishedDevotional.mockResolvedValue(null)
    await run(ID)
    expect(ogCard).toHaveBeenLastCalledWith('Renungan', 'Gereja Uji')
    getPublishedDevotional.mockClear()
    getChurchProfile.mockResolvedValue(null)
    await run('bukan-id')
    expect(getPublishedDevotional).not.toHaveBeenCalled()
    expect(ogCard).toHaveBeenLastCalledWith('Renungan', 'Lit Light')
  })
})
