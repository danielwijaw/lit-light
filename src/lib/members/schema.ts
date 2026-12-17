import { z } from 'zod'
import { normalizeWa } from '@/lib/guests/schema'

export const BRANCH_STATUSES = ['tetap', 'simpatisan', 'melayani', 'pindahan'] as const
export type BranchStatus = (typeof BRANCH_STATUSES)[number]
export const BRANCH_STATUS_LABELS: Record<BranchStatus, string> = {
  tetap: 'Jemaat tetap',
  simpatisan: 'Simpatisan',
  melayani: 'Melayani',
  pindahan: 'Pindahan',
}
export const ARCHIVE_REASONS = ['pindah', 'keluar', 'meninggal', 'lainnya'] as const
export type ArchiveReason = (typeof ARCHIVE_REASONS)[number]
export const ARCHIVE_REASON_LABELS: Record<ArchiveReason, string> = {
  pindah: 'Pindah ke gereja lain',
  keluar: 'Tidak lagi bergabung',
  meninggal: 'Meninggal dunia',
  lainnya: 'Alasan lain',
}
export const LIFE_STATUS_LABELS = { hidup: 'Hidup', meninggal: 'Meninggal' } as const
export const SEX_LABELS = { L: 'Laki-laki', P: 'Perempuan' } as const

/** Kolom jemaat per halaman daftar (spec §5a: paginasi keyset 50). */
export const PAGE_SIZE = 50

const optionalInt = (min: number, max: number) =>
  z
    .union([z.literal(''), z.coerce.number().int().min(min).max(max)])
    .transform((v) => (v === '' ? null : v))
const optionalDate = z
  .union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)])
  .refine((v) => {
    if (v === '') return true
    const d = new Date(`${v}T00:00:00Z`)
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v)
  }, 'tanggal tidak ada')
  .transform((v) => v || null)

const household = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('none') }),
  z.object({ mode: z.literal('existing'), id: z.uuid() }),
  z.object({
    mode: z.literal('new'),
    name: z.string().trim().min(1).max(100),
    address: z.string().trim().max(300),
  }),
])
export type HouseholdChoice = z.infer<typeof household>

// Teks bebas dibatasi panjangnya (AGENTS.md §4). Tidak ada NIK/KK/KTP di mana pun.
export const memberInputSchema = z
  .object({
    fullName: z.string().trim().min(1).max(120),
    nickname: z.string().trim().max(40),
    sex: z.union([z.literal(''), z.enum(['L', 'P'])]).transform((v) => v || null),
    birthDay: optionalInt(1, 31),
    birthMonth: optionalInt(1, 12),
    birthYear: optionalInt(1900, new Date().getUTCFullYear()),
    wa: z
      .string()
      .max(25)
      .transform((v, ctx) => {
        const n = normalizeWa(v)
        if (n === null) ctx.addIssue({ code: 'custom', message: 'nomor WhatsApp tidak valid' })
        return n || null
      }),
    lifeStatus: z.enum(['hidup', 'meninggal']),
    baptizedOn: optionalDate,
    sidiOn: optionalDate,
    marriedOn: optionalDate,
    branchStatus: z.enum(BRANCH_STATUSES),
    household,
  })
  .refine((m) => m.birthDay === null || m.birthMonth !== null, {
    path: ['birthDay'],
    message: 'tanggal lahir butuh bulan',
  })
  .refine(
    (m) => {
      if (m.birthDay === null || m.birthMonth === null) return true
      // tahun kabisat dipakai bila tahun kosong, supaya 29 Februari tetap sah
      const y = m.birthYear ?? 2000
      const d = new Date(Date.UTC(y, m.birthMonth - 1, m.birthDay))
      return d.getUTCMonth() === m.birthMonth - 1
    },
    { path: ['birthDay'], message: 'tanggal lahir tidak ada' },
  )
export type MemberInput = z.infer<typeof memberInputSchema>

/** Formulir → masukan. Rumah tangga: `hh` = none | new | <uuid rumah tangga yang ada>. */
export function memberFromForm(fd: FormData) {
  const s = (k: string) => {
    const v = fd.get(k)
    return typeof v === 'string' ? v : ''
  }
  const hh = s('hh')
  return memberInputSchema.safeParse({
    fullName: s('fullName'),
    nickname: s('nickname'),
    sex: s('sex'),
    birthDay: s('birthDay'),
    birthMonth: s('birthMonth'),
    birthYear: s('birthYear'),
    wa: s('wa'),
    lifeStatus: s('lifeStatus') || 'hidup',
    baptizedOn: s('baptizedOn'),
    sidiOn: s('sidiOn'),
    marriedOn: s('marriedOn'),
    branchStatus: s('branchStatus') || 'tetap',
    household:
      hh === 'new'
        ? { mode: 'new', name: s('hhName'), address: s('hhAddress') }
        : hh && hh !== 'none'
          ? { mode: 'existing', id: hh }
          : { mode: 'none' },
  })
}

/** Usia dalam tahun, atau null bila tahun lahir tidak diketahui. `now` dapat disuntik untuk tes. */
export function ageOf(
  m: { birthDay: number | null; birthMonth: number | null; birthYear: number | null },
  now = new Date(),
): number | null {
  if (m.birthYear === null) return null
  let age = now.getUTCFullYear() - m.birthYear
  if (m.birthMonth !== null) {
    const before =
      now.getUTCMonth() + 1 < m.birthMonth ||
      (now.getUTCMonth() + 1 === m.birthMonth && now.getUTCDate() < (m.birthDay ?? 1))
    if (before) age -= 1
  }
  return age
}

/** Anak (<18): data memerlukan persetujuan orang tua/wali (AGENTS.md §4). Tahun lahir tidak diketahui → bukan anak. */
export const isChild = (m: Parameters<typeof ageOf>[0], now = new Date()) => {
  const a = ageOf(m, now)
  return a !== null && a < 18
}

export const householdInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  address: z.string().trim().max(300),
})

const BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]
/** "17 Agustus 1980", "17 Agustus", "Agustus 1980", "1980" atau "" — sesuai bagian yang diketahui. */
export function birthLabel(m: {
  birthDay: number | null
  birthMonth: number | null
  birthYear: number | null
}): string {
  const parts = [m.birthDay, m.birthMonth ? BULAN[m.birthMonth - 1] : null, m.birthYear]
  return parts.filter((p) => p !== null).join(' ')
}

export const archiveInputSchema = z.object({
  reason: z.enum(ARCHIVE_REASONS),
  on: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((v) => {
      const d = new Date(`${v}T00:00:00Z`)
      return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) && v >= '1900-01-01'
    }, 'tanggal tidak ada'),
})
export type ArchiveInput = z.infer<typeof archiveInputSchema>
