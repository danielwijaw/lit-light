import { z } from 'zod'
import { monthSchema } from '@/lib/finance/schema'

export const VISIBILITIES = ['publik', 'tautan', 'sembunyi'] as const
export type Visibility = (typeof VISIBILITIES)[number]
export const VISIBILITY_LABELS: Record<Visibility, string> = {
  publik: 'Publik (siapa pun yang membuka /keuangan)',
  tautan: 'Tautan khusus (hanya terbuka lewat /keuangan?t=1)',
  sembunyi: 'Disembunyikan',
}

/** Nomor rekening: hanya angka (spasi/strip dibuang). Tidak ada nomor kartu atau data finansial pribadi. */
export const channelInputSchema = z.object({
  bank: z.string().trim().min(1).max(40),
  number: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .pipe(z.string().regex(/^\d{5,25}$/)),
  holder: z.string().trim().min(1).max(80),
  note: z.string().trim().max(120),
})
export type ChannelInput = z.infer<typeof channelInputSchema>

export const channelFromForm = (fd: FormData) =>
  channelInputSchema.safeParse({
    bank: fd.get('bank') ?? '',
    number: String(fd.get('number') ?? ''),
    holder: fd.get('holder') ?? '',
    note: fd.get('note') ?? '',
  })

/** 1–3 cerita pemakaian, tiap baris ≤ 280 huruf; tanpa nama orang/penerima bantuan (pengurus bertanggung jawab). */
export const storiesSchema = z
  .string()
  .max(1200)
  .transform((v) =>
    v
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.string().max(280)).max(3))

/** Foto ringkasan bulanan (unggahan `/media/<id>`); deskripsi wajib untuk pembaca layar. */
export const summaryPhotoSchema = z.object({
  mediaId: z.uuid(),
  width: z.number().int().positive().max(4000),
  height: z.number().int().positive().max(4000),
  alt: z.string().trim().min(1).max(160),
})
export type SummaryPhoto = z.infer<typeof summaryPhotoSchema>

export const publishInputSchema = z.object({ month: monthSchema, stories: storiesSchema })

export type SummaryTotals = {
  masuk: number
  keluar: number
  masukByCategory: { name: string; total: number }[]
  keluarByCategory: { name: string; total: number }[]
}
