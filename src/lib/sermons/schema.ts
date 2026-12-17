import { z } from 'zod'

const ymd = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`)
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v)
  }, 'tanggal tidak ada')

// Video hanya tautan https (D-32: tanpa iframe, CSP tetap ketat). Ringkasan 3–5 kalimat ≈ ≤800 huruf.
export const sermonInputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  preachedOn: ymd,
  preacher: z.string().trim().max(80),
  verseRef: z.string().trim().max(60),
  videoUrl: z.union([z.literal(''), z.url({ protocol: /^https$/ }).max(300)]),
  summary: z.string().trim().max(800),
  status: z.enum(['draf', 'terbit']),
})
export type SermonInput = z.infer<typeof sermonInputSchema>
export type Sermon = SermonInput & { id: string; branchId: string }
export const STATUS_LABELS = { draf: 'Draf', terbit: 'Terbit' } as const
