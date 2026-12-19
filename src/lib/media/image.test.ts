import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { ImageRejected, MAX_UPLOAD_BYTES, processImage, toStoryPhoto } from './image'

const make = (format: 'jpeg' | 'png' | 'webp' | 'gif', w = 100, h = 50) =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#cc3300' } })
    [format]()
    .toBuffer()
const reason = async (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: unknown) => (e instanceof ImageRejected ? e.reason : 'lain'),
  )

describe('processImage', () => {
  it('JPEG/PNG/WebP di-encode ulang ke WebP; mengecil sesuai jenis; tidak membesar', async () => {
    for (const f of ['jpeg', 'png', 'webp'] as const) {
      const r = await processImage(await make(f), 'photo')
      expect(r).toMatchObject({ width: 100, height: 50 })
      expect((await sharp(r.bytes).metadata()).format).toBe('webp')
    }
    const big = await processImage(await make('png', 3000, 1500), 'photo')
    expect(big).toMatchObject({ width: 1600, height: 800 })
    expect(await processImage(await make('png', 3000, 1500), 'logo')).toMatchObject({ width: 512 })
  })
  it('EXIF (lokasi, kamera) dibuang dan orientasi diterapkan', async () => {
    const withExif = await sharp({
      create: { width: 40, height: 20, channels: 3, background: '#003399' },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .withExif({ IFD0: { Make: 'KameraRahasia' } })
      .toBuffer()
    expect((await sharp(withExif).metadata()).exif).toBeDefined()
    const r = await processImage(withExif, 'photo')
    const meta = await sharp(r.bytes).metadata()
    expect(meta.exif).toBeUndefined()
    expect(Buffer.from(r.bytes).includes(Buffer.from('KameraRahasia'))).toBe(false)
    expect(r).toMatchObject({ width: 20, height: 40 }) // diputar 90°
  })
  it('SVG, GIF, sampah, dan berkas kosong atau terlalu besar ditolak', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>')
    expect(await reason(processImage(svg, 'photo'))).toBe('format')
    expect(await reason(processImage(await make('gif'), 'photo'))).toBe('format')
    expect(await reason(processImage(Buffer.from('bukan gambar'), 'photo'))).toBe('format')
    expect(await reason(processImage(new Uint8Array(0), 'photo'))).toBe('ukuran')
    expect(await reason(processImage(new Uint8Array(MAX_UPLOAD_BYTES + 1), 'photo'))).toBe('ukuran')
  })
})

describe('toStoryPhoto', () => {
  it('WebP → JPEG seukuran tampil (cover); berkas rusak → null', async () => {
    const out = await toStoryPhoto(await make('webp', 400, 300), { width: 200, height: 100 })
    const meta = await sharp(out!).metadata()
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 200, 100])
    expect(await toStoryPhoto(new Uint8Array([1, 2, 3]), { width: 200, height: 100 })).toBeNull()
  })
})
