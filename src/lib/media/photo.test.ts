import { beforeEach, describe, expect, it, vi } from 'vitest'

const getMedia = vi.fn()
const storageGet = vi.fn()
const toStoryPhoto = vi.fn()
vi.mock('@/lib/data/media', () => ({ getMedia: (...a: unknown[]) => getMedia(...a) }))
vi.mock('@/lib/storage', () => ({
  getStorage: () => ({ get: (...a: unknown[]) => storageGet(...a) }),
}))
vi.mock('./image', () => ({ toStoryPhoto: (...a: unknown[]) => toStoryPhoto(...a) }))

import { photoDataUri } from './photo'

const SIZE = { width: 10, height: 20 }
beforeEach(() => {
  getMedia.mockReset().mockResolvedValue({ id: 'm', key: 'media/k.webp' })
  storageGet.mockReset().mockResolvedValue({ bytes: new Uint8Array([1]) })
  toStoryPhoto.mockReset().mockResolvedValue(new Uint8Array([255, 216]))
})

describe('photoDataUri', () => {
  it('berkas dibaca dari penyimpanan, diubah seukuran, jadi data URI JPEG', async () => {
    expect(await photoDataUri('m', SIZE)).toBe('data:image/jpeg;base64,/9g=')
    expect(storageGet).toHaveBeenCalledWith('media/k.webp')
    expect(toStoryPhoto).toHaveBeenCalledWith(new Uint8Array([1]), SIZE)
  })
  it('media hilang, berkas hilang, atau konversi gagal → null', async () => {
    getMedia.mockResolvedValue(null)
    expect(await photoDataUri('m', SIZE)).toBeNull()
    getMedia.mockResolvedValue({ id: 'm', key: 'k' })
    storageGet.mockResolvedValue(null)
    expect(await photoDataUri('m', SIZE)).toBeNull()
    storageGet.mockResolvedValue({ bytes: new Uint8Array([1]) })
    toStoryPhoto.mockResolvedValue(null)
    expect(await photoDataUri('m', SIZE)).toBeNull()
  })
})
