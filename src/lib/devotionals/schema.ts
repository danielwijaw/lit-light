import { z } from 'zod'

const ymd = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`)
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v)
  }, 'tanggal tidak ada')

// Teks bebas dibatasi panjangnya (AGENTS.md §4); kutipan ayat sengaja pendek (hak cipta terjemahan).
export const devotionalInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  publishOn: ymd,
  verseRef: z.string().trim().max(60),
  verseQuote: z.string().trim().max(300),
  verseAttribution: z.string().trim().max(60),
  body: z.string().trim().max(6000),
  author: z.string().trim().max(80),
  prayer: z.string().trim().max(500).default(''),
  status: z.enum(['draf', 'terbit']),
  scope: z.enum(['church', 'branch']),
})
export type DevotionalInput = z.infer<typeof devotionalInputSchema>

/** Pesan galat di layar pengurus (daftar dan sunting). */
export const GALAT_LABELS: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengelola renungan ini.',
  isian: 'Isian belum tepat. Judul wajib diisi dan tanggal harus nyata.',
  fotoalt: 'Foto wajib diberi deskripsi singkat (untuk pembaca layar). Belum ada yang disimpan.',
  'foto-format':
    'Foto ditolak: pakai JPEG, PNG, atau WebP yang utuh (SVG tidak diterima). Isian lain sudah tersimpan.',
  'foto-ukuran': 'Foto ditolak: ukuran berkas maksimal 5 MB. Isian lain sudah tersimpan.',
  'foto-penyimpanan':
    'Penyimpanan berkas belum disiapkan, jadi foto belum bisa diunggah. Isian lain sudah tersimpan.',
}

export const STATUS_LABELS = { draf: 'Draf', terbit: 'Terbit' } as const

/** Foto renungan (opsional): berkas di `/media/<mediaId>`, deskripsi wajib untuk pembaca layar. */
export type DevotionalImage = { mediaId: string; width: number; height: number; alt: string }
export const IMAGE_ALT_MAX = 160

export type Devotional = Omit<DevotionalInput, 'scope'> & {
  id: string
  branchId: string | null
  image: DevotionalImage | null
}

/** Terbit dan tanggal tayang belum tiba. */
export const isScheduled = (d: Pick<Devotional, 'status' | 'publishOn'>, today: string) =>
  d.status === 'terbit' && d.publishOn > today

/** Teks WhatsApp: judul tebal, ayat, tautan. Tanpa isi penuh (tautan membawa pembaca ke situs). */
export function devotionalWhatsappText(
  churchName: string,
  d: Pick<Devotional, 'title' | 'verseRef' | 'verseQuote'>,
  url: string,
): string {
  const lines = [`*${d.title}*`, churchName]
  if (d.verseRef) lines.push('', d.verseQuote ? `${d.verseRef} — "${d.verseQuote}"` : d.verseRef)
  lines.push('', url)
  return lines.join('\n')
}
