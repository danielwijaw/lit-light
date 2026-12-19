import { beforeEach, describe, expect, it, vi } from 'vitest'

const loadWarta = vi.fn()
vi.mock('@/lib/data/warta', () => ({ loadWarta: (...a: unknown[]) => loadWarta(...a) }))
const photoDataUri = vi.fn()
vi.mock('@/lib/media/photo', () => ({ photoDataUri: (...a: unknown[]) => photoDataUri(...a) }))
const storyImage = vi.fn()
const ogCard = vi.fn()
vi.mock('@/lib/weeks/image', () => ({
  OG_SIZE: { width: 1200, height: 630 },
  storyImage: (...a: unknown[]) => storyImage(...a),
  ogCard: (...a: unknown[]) => ogCard(...a),
}))

import Og from './[tanggal]/opengraph-image'
import { GET } from './[tanggal]/story/[n]/route'
import OgLatest from './opengraph-image'

const data = {
  church: { name: 'Gereja Uji', theme: 'laut' },
  startsOn: '2026-12-14',
  week: { liturgicalName: 'Adven III' },
  pages: [{ sections: [] }, { sections: [] }],
}
const get = (tanggal: string, n: string) =>
  GET(new Request('http://x'), { params: Promise.resolve({ tanggal, n }) })

beforeEach(() => {
  loadWarta.mockReset().mockResolvedValue(data)
  photoDataUri.mockReset()
  storyImage.mockReset().mockReturnValue(new Response('png'))
  ogCard.mockReset().mockReturnValue(new Response('og'))
})

describe('rute gambar story', () => {
  it('slide yang ada → gambar; di luar rentang, tanggal tak cocok/rusak, n rusak → 404', async () => {
    expect((await get('2026-12-14', '2')).status).toBe(200)
    expect(storyImage).toHaveBeenCalledWith(data.pages[1], 1, 2, {
      churchName: 'Gereja Uji',
      startsOn: '2026-12-14',
      theme: 'laut',
      images: {},
    })
    for (const [t, n] of [
      ['2026-12-14', '3'],
      ['2026-12-14', '0'],
      ['2026-12-14', 'x'],
      ['2026-12-15', '1'],
      ['rusak', '1'],
    ])
      expect((await get(t, n)).status).toBe(404)
    loadWarta.mockResolvedValue(null)
    expect((await get('2026-12-14', '1')).status).toBe(404)
  })
})

describe('rute gambar story: foto halaman manual', () => {
  const photo = { mediaId: 'm1', width: 800, height: 600 }
  const withPhoto = () =>
    loadWarta.mockResolvedValue({
      ...data,
      pages: [{ sections: [], manual: { title: 'M', body: 'x', image: photo } }],
    })
  it('foto dimuat seukuran tampil dan dikirim sebagai data URI', async () => {
    withPhoto()
    photoDataUri.mockResolvedValue('data:image/jpeg;base64,/9g=')
    expect((await get('2026-12-14', '1')).status).toBe(200)
    expect(photoDataUri).toHaveBeenCalledWith('m1', { width: 824, height: 618 })
    expect(storyImage.mock.calls[0]![3].images).toEqual({ m1: 'data:image/jpeg;base64,/9g=' })
  })
  it('foto tak bisa dimuat → story tetap jadi tanpa foto; halaman tanpa foto tak memuat apa pun', async () => {
    withPhoto()
    photoDataUri.mockResolvedValue(null)
    await get('2026-12-14', '1')
    expect(storyImage.mock.calls[0]![3].images).toEqual({})
    loadWarta.mockResolvedValue(data)
    await get('2026-12-14', '1')
    expect(photoDataUri).toHaveBeenCalledTimes(1)
  })
})

describe('gambar OG warta', () => {
  it('berisi nama gereja, tanggal Minggu, nama minggu; tanpa warta → kartu umum', async () => {
    await Og({ params: Promise.resolve({ tanggal: '2026-12-14' }) })
    expect(ogCard).toHaveBeenLastCalledWith(
      'Warta Minggu, 20 Desember 2026',
      'Gereja Uji',
      'Adven III',
    )
    await OgLatest()
    expect(ogCard).toHaveBeenLastCalledWith(
      'Warta Minggu, 20 Desember 2026',
      'Gereja Uji',
      'Adven III',
    )
    loadWarta.mockResolvedValue(null)
    await Og({ params: Promise.resolve({ tanggal: 'x' }) })
    expect(ogCard).toHaveBeenLastCalledWith('Warta jemaat', 'Lit Light')
    await OgLatest()
    expect(ogCard).toHaveBeenLastCalledWith('Warta jemaat', 'Lit Light')
  })
})
