import { z } from 'zod'

export const INTERESTS = ['komsel', 'pelayanan', 'didoakan', 'dihubungi_pendeta'] as const
export type Interest = (typeof INTERESTS)[number]
export const INTEREST_LABELS: Record<Interest, string> = {
  komsel: 'Ingin ikut komsel',
  pelayanan: 'Ingin melayani',
  didoakan: 'Ingin didoakan',
  dihubungi_pendeta: 'Ingin dihubungi pendeta',
}

export const GUEST_STATUSES = ['baru', 'dihubungi', 'selesai'] as const
export type GuestStatus = (typeof GUEST_STATUSES)[number]
export const STATUS_LABELS: Record<GuestStatus, string> = {
  baru: 'Baru',
  dihubungi: 'Sudah dihubungi',
  selesai: 'Selesai',
}

/** Nomor WA Indonesia → `628…`; kosong tetap kosong; selain itu `null` (tidak valid). */
export function normalizeWa(raw: string): string | null {
  const digits = raw.replace(/[\s().-]/g, '')
  if (digits === '') return ''
  const intl = digits.startsWith('+62')
    ? digits.slice(1)
    : digits.startsWith('0')
      ? `62${digits.slice(1)}`
      : digits
  return /^628\d{7,12}$/.test(intl) ? intl : null
}

export const guestInputSchema = z.object({
  nickname: z.string().trim().min(1).max(60),
  wa: z
    .string()
    .max(25)
    .transform((v, ctx) => {
      const n = normalizeWa(v)
      if (n === null) ctx.addIssue({ code: 'custom', message: 'nomor WhatsApp tidak valid' })
      return n ?? ''
    }),
  companions: z.string().trim().max(100),
  interests: z.array(z.enum(INTERESTS)).max(INTERESTS.length),
  consent: z.literal(true),
})
export type GuestInput = z.infer<typeof guestInputSchema>

/** Retensi bawaan kartu tamu: 12 bulan (docs/security.md §4). */
export const GUEST_RETENTION_MONTHS = 12
/** Tamu yang belum dihubungi lebih dari ini ditandai di antrean (spec §4.11). */
export const FOLLOW_UP_DAYS = 7
/** Batas global per cabang per menit — pengganti rate limit per IP agar IP tidak disimpan. */
export const GUEST_THROTTLE_PER_MINUTE = 10

export const guestFromForm = (fd: FormData) =>
  guestInputSchema.safeParse({
    nickname: fd.get('nickname') ?? '',
    wa: fd.get('wa') ?? '',
    companions: fd.get('companions') ?? '',
    interests: fd.getAll('interests'),
    consent: fd.get('consent') === 'on',
  })

/** Tamu "baru" yang belum dihubungi lebih dari FOLLOW_UP_DAYS hari. */
export function isOverdue(
  guest: { status: GuestStatus; createdAt: string },
  now: number = Date.now(),
): boolean {
  return guest.status === 'baru' && now - Date.parse(guest.createdAt) > FOLLOW_UP_DAYS * 86_400_000
}
