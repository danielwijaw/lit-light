import { z } from 'zod'
import { normalizeWa } from '@/lib/guests/schema'

export const PRAYER_STATUSES = ['baru', 'didoakan', 'ditutup'] as const
export type PrayerStatus = (typeof PRAYER_STATUSES)[number]
export const PRAYER_STATUS_LABELS: Record<PrayerStatus, string> = {
  baru: 'Baru',
  didoakan: 'Sudah didoakan',
  ditutup: 'Ditutup',
}

/** Retensi (docs/security.md §4): dihapus 90 hari setelah ditutup; yang tak pernah ditutup, 12 bulan sejak masuk. */
export const PRAYER_CLOSED_RETENTION_DAYS = 90
export const PRAYER_OPEN_RETENTION_MONTHS = 12
/** Batas global per cabang per menit (pengganti rate limit per IP agar IP tidak disimpan). */
export const PRAYER_THROTTLE_PER_MINUTE = 10

export const prayerInputSchema = z.object({
  body: z.string().trim().min(1).max(1000),
  name: z
    .string()
    .trim()
    .max(60)
    .transform((v) => v || null),
  wa: z
    .string()
    .max(25)
    .transform((v, ctx) => {
      const n = normalizeWa(v)
      if (n === null) ctx.addIssue({ code: 'custom', message: 'nomor WhatsApp tidak valid' })
      return n ?? ''
    }),
  shareInBulletin: z.boolean(),
  consent: z.literal(true),
})
export type PrayerInput = z.infer<typeof prayerInputSchema>

export const prayerFromForm = (fd: FormData) =>
  prayerInputSchema.safeParse({
    body: fd.get('body') ?? '',
    name: fd.get('name') ?? '',
    wa: fd.get('wa') ?? '',
    shareInBulletin: fd.get('shareInBulletin') === 'on',
    consent: fd.get('consent') === 'on',
  })

/** Pokok doa warta: ringkasan tanpa detail pribadi yang ditulis pengurus; tidak boleh memuat deretan angka panjang (nomor/NIK). */
export const bulletinTextSchema = z
  .string()
  .trim()
  .max(160)
  .refine((v) => v.replace(/\D/g, '').length < 8, 'jangan menulis nomor')
  .transform((v) => v || null)
