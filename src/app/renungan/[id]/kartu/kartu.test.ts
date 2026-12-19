import { beforeEach, describe, expect, it, vi } from 'vitest'

const getChurchProfile = vi.fn()
const getPublishedDevotional = vi.fn()
const photoDataUri = vi.fn()
const verseCard = vi.fn()
vi.mock('@/lib/data/church', () => ({ getChurchProfile: () => getChurchProfile() }))
vi.mock('@/lib/data/devotionals', () => ({
  getPublishedDevotional: (...a: unknown[]) => getPublishedDevotional(...a),
}))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/media/photo', () => ({ photoDataUri: (...a: unknown[]) => photoDataUri(...a) }))
vi.mock('@/lib/weeks/image', () => ({
  STORY_SIZE: { width: 1080, height: 1920 },
  verseCard: (...a: unknown[]) => verseCard(...a),
}))

import { GET } from './route'

const ID = '123e4567-e89b-12d3-a456-426614174000'
const get = (id: string) => GET(new Request('http://x'), { params: Promise.resolve({ id }) })
const item = {
  title: 'Terang',
  verseRef: 'Yoh 1:5',
  verseQuote: 'Terang itu bercahaya.',
  verseAttribution: 'TB',
  image: null,
}

beforeEach(() => {
  getChurchProfile.mockReset().mockResolvedValue({ name: 'Gereja Uji', theme: 'laut' })
  getPublishedDevotional.mockReset().mockResolvedValue(item)
  photoDataUri.mockReset()
  verseCard.mockReset().mockReturnValue(new Response('png'))
})

describe('rute kartu ayat 9:16', () => {
  it('renungan tayang dengan kutipan → kartu dari teks yang diketik pengurus', async () => {
    expect((await get(ID)).status).toBe(200)
    expect(getPublishedDevotional).toHaveBeenCalledWith(
      ID,
      'b1',
      expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
    )
    expect(verseCard).toHaveBeenCalledWith(
      {
        quote: 'Terang itu bercahaya.',
        ref: 'Yoh 1:5',
        attribution: 'TB',
        title: 'Terang',
        churchName: 'Gereja Uji',
        theme: 'laut',
      },
      undefined,
    )
    expect(photoDataUri).not.toHaveBeenCalled()
  })
  it('dengan foto → latar foto seukuran story; foto gagal → kartu polos', async () => {
    getPublishedDevotional.mockResolvedValue({
      ...item,
      image: { mediaId: 'm1', width: 800, height: 600, alt: 'x' },
    })
    photoDataUri.mockResolvedValue('data:image/jpeg;base64,AA==')
    await get(ID)
    expect(photoDataUri).toHaveBeenCalledWith('m1', { width: 1080, height: 1920 })
    expect(verseCard.mock.calls[0]![1]).toBe('data:image/jpeg;base64,AA==')
    photoDataUri.mockResolvedValue(null)
    await get(ID)
    expect(verseCard.mock.calls[1]![1]).toBeUndefined()
  })
  it('tanpa profil gereja → nama dan tema bawaan', async () => {
    getChurchProfile.mockResolvedValue(null)
    await get(ID)
    expect(verseCard.mock.calls[0]![0]).toMatchObject({ churchName: 'Lit Light', theme: 'pelita' })
  })
  it('draf/belum tayang/tanpa kutipan/id rusak → 404 tanpa menyentuh data', async () => {
    getPublishedDevotional.mockResolvedValue(null)
    expect((await get(ID)).status).toBe(404)
    getPublishedDevotional.mockResolvedValue({ ...item, verseQuote: '' })
    expect((await get(ID)).status).toBe(404)
    getPublishedDevotional.mockClear()
    expect((await get('bukan-id')).status).toBe(404)
    expect(getPublishedDevotional).not.toHaveBeenCalled()
    expect(verseCard).not.toHaveBeenCalled()
  })
})
