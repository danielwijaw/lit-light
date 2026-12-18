import { z } from 'zod'

export const LAYOUTS = ['atas', 'samping', 'penuh'] as const

// Foto dari unggahan (`/media/<id>`, sudah WebP tanpa EXIF). Teks alternatif wajib: pembaca layar dan jemaat sepuh.
export const schema = z.object({
  mediaId: z.uuid(),
  width: z.number().int().positive().max(4000),
  height: z.number().int().positive().max(4000),
  alt: z.string().trim().min(1).max(160),
  caption: z.string().trim().max(160),
  layout: z.enum(LAYOUTS),
})
export const defaults = { mediaId: '', width: 0, height: 0, alt: '', caption: '', layout: 'atas' }
export const fromForm = (get: (f: string) => string) => ({
  mediaId: get('mediaId'),
  width: Number(get('width')) || 0,
  height: Number(get('height')) || 0,
  alt: get('alt'),
  caption: get('caption'),
  layout: get('layout') || 'atas',
})
