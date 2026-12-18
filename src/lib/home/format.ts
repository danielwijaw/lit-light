import { jam, sundayLabel } from '@/lib/weeks/content'

export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const
export const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const

/** "Minggu, 20 Desember" (papan tidak memuat tahun). */
export const sundayShort = (startsOn: string) => sundayLabel(startsOn).replace(/ \d{4}$/, '')

/** "07.00" → ["0","7",".","0","0"] untuk ubin angka papan. */
export const timeGlyphs = (time: string) => jam(time).split('')

/** Kutipan renungan untuk beranda: paragraf pertama, dipotong di batas kata. */
export function excerpt(body: string, max = 180): string {
  const first = body.trim().split(/\n\s*\n/)[0] ?? ''
  if (first.length <= max) return first
  return `${first.slice(0, max).replace(/\s+\S*$/, '')}…`
}

/** Tautan Google Maps dari alamat teks (tanpa koordinat tersimpan). */
export const mapsLink = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`

/** Lagu semua ibadah, urut, tanpa duplikat (papan menampilkan satu daftar bernomor). */
export function boardSongs(services: { songs: string[] }[]): string[] {
  return [...new Set(services.flatMap((s) => s.songs))]
}
