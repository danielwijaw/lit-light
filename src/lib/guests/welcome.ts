import { z } from 'zod'
import { normalizeWa } from './schema.ts'

const t = (max: number) => z.string().trim().max(max)

// Jawaban singkat untuk tamu (spec §4.11). Default = template kharismatik/Pentakosta (D-27); gereja bisa menimpa.
export const welcomeSchema = z.object({
  style: t(300),
  duration: t(200),
  dress: t(200),
  language: t(200),
  kids: t(300),
  access: t(300),
  giving: t(300),
  whenArrive: t(400),
  waContact: z.string().regex(/^(628\d{7,12})?$/),
  // Foto sambutan (unggahan, `/media/<id>`): deskripsi wajib untuk pembaca layar.
  photo: z
    .object({
      mediaId: z.uuid(),
      width: z.number().int().positive().max(4000),
      height: z.number().int().positive().max(4000),
      alt: t(160).min(1),
    })
    .nullable()
    .default(null),
})
export type Welcome = z.infer<typeof welcomeSchema>

export const DEFAULT_WELCOME: Welcome = {
  style: 'Pujian dan penyembahan dengan band, doa bersama, lalu firman Tuhan.',
  duration: 'Sekitar 90 menit.',
  dress: 'Bebas dan sopan; datanglah dengan pakaian yang nyaman.',
  language: 'Bahasa Indonesia.',
  kids: 'Tanyakan kepada penyambut tentang kelas atau ruang untuk anak.',
  access: 'Tanyakan kepada penyambut tentang parkir dan akses kursi roda.',
  giving: 'Tidak perlu. Tamu datang saja, kami senang Bapak/Ibu hadir.',
  whenArrive:
    'Penyambut di pintu akan menyapa dan mengantar Anda ke tempat duduk. Tidak ada yang wajib Anda lakukan.',
  waContact: '',
  photo: null,
}

/** Kolom teks formulir penyunting sambutan, berurutan seperti di halaman. */
export const WELCOME_FIELDS = [
  ['style', 'Seperti apa ibadahnya?', 300],
  ['duration', 'Berapa lama ibadahnya?', 200],
  ['dress', 'Pakai baju apa?', 200],
  ['language', 'Bahasa yang dipakai', 200],
  ['kids', 'Bagaimana dengan anak?', 300],
  ['access', 'Parkir dan akses', 300],
  ['giving', 'Perlu memberi persembahan?', 300],
  ['whenArrive', 'Saat tamu tiba', 400],
] as const

/**
 * Formulir → isian sambutan. `photo` datang dari pemanggil (hasil unggah atau foto lama), bukan dari isian bebas.
 * Nomor WA dinormalkan ke `628…`; tidak valid → `null`.
 */
export function welcomeFromForm(
  fd: FormData,
  photo: Welcome['photo'],
): { ok: true; data: Welcome } | { ok: false } {
  const get = (k: string) => {
    const v = fd.get(k)
    return typeof v === 'string' ? v : ''
  }
  const wa = normalizeWa(get('waContact').slice(0, 25))
  if (wa === null) return { ok: false }
  const parsed = welcomeSchema.safeParse({
    ...Object.fromEntries(WELCOME_FIELDS.map(([k]) => [k, get(k)])),
    waContact: wa,
    photo,
  })
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false }
}
