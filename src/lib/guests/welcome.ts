import { z } from 'zod'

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
}
