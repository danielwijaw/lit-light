import { z } from 'zod'

export const DAY_LABELS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const
export const KOMSEL_STATUSES = ['aktif', 'disembunyikan'] as const
export const KOMSEL_STATUS_LABELS = { aktif: 'Tampil', disembunyikan: 'Disembunyikan' } as const

const text = (max: number) => z.string().trim().max(max)

// Tidak ada kolom alamat rumah atau kontak pribadi (AGENTS.md §4): hanya wilayah umum dan nama panggilan.
export const komselInputSchema = z.object({
  name: text(80).min(1),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  area: text(100).min(1),
  description: text(300),
  leaderNickname: text(40),
  status: z.enum(KOMSEL_STATUSES),
})
export type KomselInput = z.output<typeof komselInputSchema>

export type Komsel = KomselInput & { id: string; branchId: string; branchName: string }

export type KomselFilter = { branchId?: string; area?: string; day?: number }

export function filterKomsel<T extends Komsel>(items: T[], f: KomselFilter): T[] {
  const area = f.area?.trim().toLowerCase()
  return items.filter(
    (k) =>
      (!f.branchId || k.branchId === f.branchId) &&
      (f.day === undefined || k.dayOfWeek === f.day) &&
      (!area || k.area.toLowerCase().includes(area)),
  )
}

/** Query string publik → saringan; nilai tak valid diabaikan. */
export function filterFromQuery(q: {
  cabang?: string
  wilayah?: string
  hari?: string
}): KomselFilter {
  const day = q.hari !== undefined && /^[0-6]$/.test(q.hari) ? Number(q.hari) : undefined
  return {
    branchId: q.cabang && z.uuid().safeParse(q.cabang).success ? q.cabang : undefined,
    area: q.wilayah ? q.wilayah.slice(0, 100) : undefined,
    day,
  }
}

export const komselFromForm = (f: FormData) =>
  komselInputSchema.safeParse(
    Object.fromEntries(Object.keys(komselInputSchema.shape).map((k) => [k, f.get(k) ?? ''])),
  )
