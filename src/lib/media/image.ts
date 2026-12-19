import sharp from 'sharp'

// Pipeline unggah gambar (docs/security.md §Upload): format dibatasi, SVG ditolak, di-decode lalu di-encode ulang
// ke WebP di server sehingga EXIF/lokasi dan muatan tersembunyi hilang. Orientasi EXIF diterapkan sebelum dibuang.
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const ALLOWED = new Set(['jpeg', 'png', 'webp'])
const MAX_PIXELS = 40_000_000
export const SIZES = { logo: 512, photo: 1600 } as const
export type ImageKind = keyof typeof SIZES

export type ImageError = 'ukuran' | 'format'
export class ImageRejected extends Error {
  constructor(readonly reason: ImageError) {
    super(reason)
  }
}

export type ProcessedImage = { bytes: Uint8Array; width: number; height: number }

export async function processImage(input: Uint8Array, kind: ImageKind): Promise<ProcessedImage> {
  if (input.byteLength === 0 || input.byteLength > MAX_UPLOAD_BYTES)
    throw new ImageRejected('ukuran')
  try {
    const src = sharp(input, { limitInputPixels: MAX_PIXELS, failOn: 'error' })
    const meta = await src.metadata()
    if (!meta.format || !ALLOWED.has(meta.format)) throw new ImageRejected('format')
    const { data, info } = await src
      .rotate()
      .resize({ width: SIZES[kind], height: SIZES[kind], fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true })
    return { bytes: new Uint8Array(data), width: info.width, height: info.height }
  } catch (e) {
    if (e instanceof ImageRejected) throw e
    throw new ImageRejected('format') // rusak, terlalu besar pikselnya, atau bukan gambar
  }
}

/**
 * Foto untuk kartu story: Satori tidak bisa menggambar WebP, jadi diubah ke JPEG seukuran tampilnya (dipotong
 * `cover`). Berkas sumber sudah lolos `processImage`; galat apa pun → null supaya story tetap jadi tanpa foto.
 */
export async function toStoryPhoto(
  bytes: Uint8Array,
  size: { width: number; height: number },
): Promise<Uint8Array | null> {
  try {
    const out = await sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: 'error' })
      .resize({ ...size, fit: 'cover' })
      .jpeg({ quality: 85 })
      .toBuffer()
    return new Uint8Array(out)
  } catch {
    return null
  }
}
