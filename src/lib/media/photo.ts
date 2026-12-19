import { getMedia } from '@/lib/data/media'
import { getStorage } from '@/lib/storage'
import { toStoryPhoto } from './image'

/**
 * Foto dari penyimpanan sebagai data URI JPEG seukuran `size` (dipotong `cover`), untuk digambar Satori
 * (ImageResponse) yang tidak bisa memakai WebP. Media/berkas hilang atau gagal diubah → `null`, sehingga gambar
 * tetap jadi tanpa foto.
 */
export async function photoDataUri(
  mediaId: string,
  size: { width: number; height: number },
): Promise<string | null> {
  const media = await getMedia(mediaId)
  const file = media ? await getStorage().get(media.key) : null
  const jpeg = file ? await toStoryPhoto(file.bytes, size) : null
  return jpeg ? `data:image/jpeg;base64,${Buffer.from(jpeg).toString('base64')}` : null
}
