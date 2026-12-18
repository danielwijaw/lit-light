import { z } from 'zod'
import { churchProfileSchema, type ChurchProfileInput } from './schema'
import type { ServiceTime } from '@/lib/data/church'

// Wizard awal "Persiapan situs" (docs/design.md §5, kanvas Tema): 5 langkah.
export const SETUP_STEPS = [
  {
    n: 1,
    title: 'Nama gereja',
    ask: 'Siapa nama gereja Anda?',
    hint: 'Tampil di beranda dan footer.',
  },
  {
    n: 2,
    title: 'Pilih warna',
    ask: 'Pilih warna situs gereja',
    hint: 'Klik salah satu. Semua pilihan sudah dicek supaya tulisan tetap mudah dibaca. Bisa diganti kapan saja.',
  },
  {
    n: 3,
    title: 'Jadwal ibadah',
    ask: 'Kapan ibadah rutin diadakan?',
    hint: 'Muncul di beranda dan jadi dasar Siapkan Minggu.',
  },
  {
    n: 4,
    title: 'Alamat dan kontak',
    ask: 'Di mana jemaat bisa menemukan Anda?',
    hint: 'Alamat untuk tombol petunjuk arah, nomor WhatsApp untuk pertanyaan jemaat.',
  },
  {
    n: 5,
    title: 'Persembahan',
    ask: 'Terakhir: persembahan',
    hint: 'QRIS dan rekening dikelola di halaman Keuangan.',
  },
] as const
export const LAST_SETUP_STEP = SETUP_STEPS.length

export function clampSetupStep(raw: unknown): number {
  const n = Number(raw)
  return Number.isInteger(n) && n >= 1 && n <= LAST_SETUP_STEP ? n : 1
}

/** Isian langkah yang menyunting profil; kolom profil lain tidak tersentuh. */
const PROFILE_FIELDS: Record<number, (keyof ChurchProfileInput)[]> = {
  1: ['name', 'tagline'],
  2: ['theme', 'textScale'],
  4: ['address', 'city', 'officeHours', 'officeWa', 'greeterName'],
}

export function applyProfileStep(
  current: ChurchProfileInput,
  step: number,
  fd: FormData,
): ChurchProfileInput | null {
  const keys = PROFILE_FIELDS[step]
  if (!keys) return current
  const next: Record<string, unknown> = { ...current }
  for (const k of keys) next[k] = fd.get(k) ?? ''
  const parsed = churchProfileSchema.safeParse(next)
  return parsed.success ? parsed.data : null
}

export const SERVICE_TIME_ROWS = 8

const timeSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  label: z.string().trim().min(1).max(60),
})

/** Baris dengan nama kosong dilewati; minimal satu jadwal. */
export function serviceTimesFromForm(fd: FormData): ServiceTime[] | null {
  const rows: ServiceTime[] = []
  for (let i = 0; i < SERVICE_TIME_ROWS; i++) {
    const label = String(fd.get(`t${i}_label`) ?? '').trim()
    if (!label) continue
    const r = timeSchema.safeParse({
      dayOfWeek: fd.get(`t${i}_day`),
      startTime: fd.get(`t${i}_time`),
      label,
    })
    if (!r.success) return null
    rows.push(r.data)
  }
  return rows.length > 0 ? rows : null
}
