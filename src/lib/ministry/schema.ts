import { z } from 'zod'

export const ymd = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`)
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v)
  }, 'tanggal tidak ada')

export const roleInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  headcount: z.coerce.number().int().min(1).max(20),
})
export type RoleInput = z.infer<typeof roleInputSchema>

export const ASSIGNMENT_STATUSES = ['pending', 'accepted', 'declined', 'swapped'] as const
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number]
export const ASSIGNMENT_LABELS: Record<AssignmentStatus, string> = {
  pending: 'Belum konfirmasi',
  accepted: 'Bersedia',
  declined: 'Berhalangan',
  swapped: 'Ditukar',
}

/** Peran contoh (spec §4.5) yang ditawarkan saat belum ada satu pun. */
export const SUGGESTED_ROLES = [
  'Pemimpin Pujian (WL)',
  'Singer',
  'Pemain Musik',
  'Multimedia / LCD',
  'Kolektan',
  'Pembaca Ayat',
  'Pendoa Syafaat',
  'Penerima Tamu',
] as const

/** Minggu terdekat (hari ini jika Minggu), format YYYY-MM-DD. */
export function nextSunday(today: string): string {
  const d = new Date(`${today}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7))
  return d.toISOString().slice(0, 10)
}

export function shiftDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Semua hari Minggu pada bulan `YYYY-MM`. */
export function sundaysOf(month: string): string[] {
  const out: string[] = []
  const d = new Date(`${month}-01T00:00:00Z`)
  d.setUTCDate(1 + ((7 - d.getUTCDay()) % 7))
  while (d.toISOString().slice(0, 7) === month) {
    out.push(d.toISOString().slice(0, 10))
    d.setUTCDate(d.getUTCDate() + 7)
  }
  return out
}

export const generateInputSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .refine((m) => ymd.safeParse(`${m}-01`).success, 'bulan tidak ada'),
  max: z.coerce.number().int().min(1).max(8),
})

/** Nama untuk tampilan publik: panggilan bila ada, jika tidak nama depan + inisial nama akhir ("Budi S."). */
export function publicName(fullName: string, nickname: string): string {
  const nick = nickname.trim()
  if (nick) return nick
  const parts = fullName.trim().split(/\s+/)
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0]
}
