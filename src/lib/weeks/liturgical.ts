import { addDays } from './content'

/** Paskah (kalender Gregorian, algoritma Meeus/Jones/Butcher) sebagai YYYY-MM-DD. */
export function easterSunday(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']

/**
 * Saran nama minggu untuk hari Minggu tertentu (YYYY-MM-DD), atau '' bila minggu biasa. Hanya saran:
 * pengurus bisa mengganti, dan kalender tiap denominasi berbeda (docs/spec.md §4.0).
 */
export function liturgicalName(sunday: string): string {
  const year = Number(sunday.slice(0, 4))

  // Adven: empat Minggu sebelum 25 Desember (Minggu Adven IV = Minggu terakhir sebelum Natal).
  const christmas = new Date(`${year}-12-25T00:00:00Z`)
  const lastAdvent = addDays(
    `${year}-12-25`,
    -(christmas.getUTCDay() === 0 ? 7 : christmas.getUTCDay()),
  )
  for (let n = 0; n < 4; n++) {
    if (sunday === addDays(lastAdvent, -7 * (3 - n))) return `Minggu Adven ${ROMAN[n]}`
  }
  if (sunday === `${year}-12-25`) return 'Hari Natal'
  if (sunday > `${year}-12-25` && sunday <= `${year}-12-31`) return 'Minggu sesudah Natal'

  const easter = easterSunday(year)
  const diff = Math.round(
    (Date.parse(`${sunday}T00:00:00Z`) - Date.parse(`${easter}T00:00:00Z`)) / 86_400_000,
  )
  if (diff === 0) return 'Minggu Paskah'
  if (diff === -7) return 'Minggu Palma'
  if (diff === 49) return 'Minggu Pentakosta'
  if (diff === 56) return 'Minggu Trinitas'
  if (diff <= -14 && diff >= -42 && diff % 7 === 0)
    return `Minggu Pra-Paskah ${ROMAN[(diff + 42) / 7]}`
  if (diff > 0 && diff < 49 && diff % 7 === 0)
    return `Minggu Paskah ${ROMAN[diff / 7]}`.replace(/ undefined$/, '')
  return ''
}
