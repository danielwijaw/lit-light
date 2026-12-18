import { z } from 'zod'

// Isi satu minggu (docs/spec.md §4.0). Teks bebas dibatasi panjangnya (AGENTS.md §4).
const text = (max: number) => z.string().trim().max(max)

export const serviceSchema = z.object({
  label: text(60).min(1),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'format jam HH:MM'),
  theme: text(120),
  scriptureRef: text(60),
  preacher: text(80),
  livestreamUrl: z.union([z.literal(''), z.url({ protocol: /^https$/ }).max(300)]).default(''),
  songs: z.array(text(80).min(1)).max(8).default([]),
})

export const announcementSchema = z.object({
  kind: z.enum(['umum', 'sukacita', 'dukacita']),
  text: text(300).min(1),
})

export const MANUAL_PAGE_MAX = 3

// Halaman manual warta (D-66): tulisan pengurus yang tidak datang dari modul lain, mis. renungan panjang.
// Teks polos; foto dari unggahan (`/media/<id>`) dengan deskripsi wajib.
export const manualPageSchema = z
  .object({
    title: text(100).min(1),
    body: text(4000),
    image: z
      .object({
        mediaId: z.uuid(),
        width: z.number().int().positive().max(4000),
        height: z.number().int().positive().max(4000),
        alt: text(160).min(1),
      })
      .nullable()
      .default(null),
  })
  .refine((p) => p.body !== '' || p.image !== null, { path: ['body'], message: 'isi atau foto' })

export const weekContentSchema = z.object({
  liturgicalName: text(60).default(''),
  services: z.array(serviceSchema).min(1).max(6),
  announcements: z.array(announcementSchema).max(10).default([]),
  manualPages: z.array(manualPageSchema).max(MANUAL_PAGE_MAX).default([]),
})

export type WeekContent = z.infer<typeof weekContentSchema>
export type WeekService = z.infer<typeof serviceSchema>
export type ManualPage = z.infer<typeof manualPageSchema>

const JAKARTA = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Tanggal kalender WIB sebagai `YYYY-MM-DD`. */
export function jakartaDate(at: Date): string {
  return JAKARTA.format(at)
}

const MS_DAY = 86_400_000
const parse = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`)
const format = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export function addDays(ymd: string, days: number): string {
  return format(parse(ymd) + days * MS_DAY)
}

/** Hari Senin (WIB) dari minggu yang memuat `at`. Minggu = hari terakhir (spec: Senin–Minggu). */
export function weekStart(at: Date): string {
  const ymd = jakartaDate(at)
  const dow = new Date(parse(ymd)).getUTCDay() // 0 = Minggu
  return addDays(ymd, -((dow + 6) % 7))
}

export const isMonday = (ymd: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(ymd) && new Date(parse(ymd)).getUTCDay() === 1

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

/** Hari ibadah utama = Minggu di akhir minggu itu. Contoh: "Minggu, 20 Desember 2026". */
export function sundayLabel(startsOn: string): string {
  const [y, m, d] = addDays(startsOn, 6).split('-').map(Number)
  return `Minggu, ${d} ${BULAN[m - 1]} ${y}`
}

export const jam = (time: string) => time.replace(':', '.')

/** Teks siap tempel ke WhatsApp (`*tebal*`, baris rapi), docs/spec.md §4.0 keluaran 3. */
export function whatsappText(
  churchName: string,
  startsOn: string,
  week: WeekContent,
  roster: { roleName: string; names: string[] }[] = [],
  wartaUrl = '',
): string {
  const lines: string[] = [`*${churchName}*`, sundayLabel(startsOn)]
  if (week.liturgicalName) lines.push(week.liturgicalName)

  for (const s of week.services) {
    lines.push('', `*${s.label}* — pukul ${jam(s.time)} WIB`)
    if (s.theme) lines.push(`Tema: ${s.theme}`)
    if (s.scriptureRef) lines.push(`Ayat: ${s.scriptureRef}`)
    if (s.preacher) lines.push(`Pembicara: ${s.preacher}`)
    if (s.songs.length) lines.push(`Lagu: ${s.songs.join(', ')}`)
    if (s.livestreamUrl) lines.push(`Ikut dari rumah: ${s.livestreamUrl}`)
  }

  if (roster.length) {
    lines.push('', '*Petugas*')
    for (const r of roster) lines.push(`• ${r.roleName}: ${r.names.join(', ')}`)
  }

  if (week.announcements.length) {
    lines.push('', '*Kabar jemaat*')
    for (const a of week.announcements) {
      const prefix =
        a.kind === 'sukacita' ? 'Sukacita: ' : a.kind === 'dukacita' ? 'Dukacita: ' : ''
      lines.push(`• ${prefix}${a.text}`)
    }
  }
  if (wartaUrl) lines.push('', `Warta lengkap: ${wartaUrl}`)
  lines.push('', 'Tuhan memberkati. Shalom.')
  return lines.join('\n')
}

/** Menyalin ke clipboard; `false` bila ditolak/tidak tersedia (mis. bukan HTTPS). */
export async function copyToClipboard(
  text: string,
  clipboard: Pick<Clipboard, 'writeText'> | undefined,
): Promise<boolean> {
  try {
    await clipboard!.writeText(text)
    return true
  } catch {
    return false
  }
}
