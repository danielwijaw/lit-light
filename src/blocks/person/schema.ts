import { z } from 'zod'

// Foto opsional dari unggahan (`/media/<id>`, sudah WebP tanpa EXIF). Teks alternatif dibuat dari nama, jadi tak ada isian tambahan.
// Blok lama tanpa foto tetap sah: kolom foto bernilai bawaan.
export const schema = z.object({
  name: z.string().trim().min(1).max(80),
  role: z.string().trim().max(80),
  bio: z.string().trim().max(500),
  photoMediaId: z.union([z.literal(''), z.uuid()]).default(''),
  photoWidth: z.number().int().min(0).max(4000).default(0),
  photoHeight: z.number().int().min(0).max(4000).default(0),
})
export const defaults = {
  name: '',
  role: '',
  bio: '',
  photoMediaId: '',
  photoWidth: 0,
  photoHeight: 0,
}
export const fromForm = (get: (f: string) => string) => {
  const removed = get('removePhoto') === 'on'
  return {
    name: get('name'),
    role: get('role'),
    bio: get('bio'),
    photoMediaId: removed ? '' : get('photoMediaId'),
    photoWidth: removed ? 0 : Number(get('photoWidth')) || 0,
    photoHeight: removed ? 0 : Number(get('photoHeight')) || 0,
  }
}
