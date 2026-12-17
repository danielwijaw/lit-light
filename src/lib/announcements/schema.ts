import { z } from 'zod'

const ymd = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`)
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v)
  }, 'tanggal tidak ada')

export const KINDS = ['umum', 'sukacita', 'dukacita'] as const
export type Kind = (typeof KINDS)[number]
export const KIND_LABELS: Record<Kind, string> = {
  umum: 'Pengumuman',
  sukacita: 'Sukacita',
  dukacita: 'Dukacita',
}
export const STATUS_LABELS = { draf: 'Draf', terbit: 'Terbit' } as const

// Teks bebas dibatasi (AGENTS.md §4). Kabar jemaat yang terbit wajib berizin keluarga (security.md §4).
export const announcementInputSchema = z
  .object({
    kind: z.enum(KINDS),
    title: z.string().trim().min(1).max(120),
    body: z.string().trim().max(600),
    startsOn: ymd,
    endsOn: ymd,
    status: z.enum(['draf', 'terbit']),
    familyConsent: z.preprocess((v) => v === 'on' || v === true, z.boolean()),
    scope: z.enum(['church', 'branch']),
  })
  .refine((v) => v.endsOn >= v.startsOn, { path: ['endsOn'], message: 'periode terbalik' })
  .refine((v) => v.kind === 'umum' || v.status === 'draf' || v.familyConsent, {
    path: ['familyConsent'],
    message: 'izin keluarga wajib',
  })
export type AnnouncementInput = z.infer<typeof announcementInputSchema>

export type Announcement = Omit<AnnouncementInput, 'scope'> & {
  id: string
  branchId: string | null
}

/** Terbit dan periode tampil belum mulai. */
export const isUpcoming = (a: Pick<Announcement, 'status' | 'startsOn'>, today: string) =>
  a.status === 'terbit' && a.startsOn > today
/** Terbit tetapi periode sudah lewat. */
export const isExpired = (a: Pick<Announcement, 'status' | 'endsOn'>, today: string) =>
  a.status === 'terbit' && a.endsOn < today
