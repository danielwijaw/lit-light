import { randomUUID } from 'node:crypto'
import { createMedia } from '@/lib/data/media'
import { getStorage, StorageNotConfiguredError } from '@/lib/storage'
import { ImageRejected, processImage, type ImageError, type ImageKind } from './image'

export type UploadResult =
  | { ok: true; id: string; width: number; height: number }
  | { ok: false; error: ImageError | 'penyimpanan' }

/** Pilihan berkas dari formulir: kosong (tidak memilih) → `null`, bukan galat. */
export function pickedFile(v: FormDataEntryValue | null): File | null {
  return v instanceof File && v.size > 0 ? v : null
}

/** Proses gambar lalu simpan; nama berkas acak, tanpa nama asli (bisa memuat data pribadi). */
export async function uploadImage(
  file: File,
  kind: ImageKind,
  userId: string,
): Promise<UploadResult> {
  try {
    const img = await processImage(new Uint8Array(await file.arrayBuffer()), kind)
    const key = `media/${randomUUID()}.webp`
    await getStorage().put(key, img.bytes, 'image/webp')
    const rec = await createMedia(
      { key, width: img.width, height: img.height, bytes: img.bytes.byteLength },
      userId,
    )
    return { ok: true, id: rec.id, width: img.width, height: img.height }
  } catch (e) {
    if (e instanceof ImageRejected) return { ok: false, error: e.reason }
    if (e instanceof StorageNotConfiguredError) return { ok: false, error: 'penyimpanan' }
    throw e
  }
}
