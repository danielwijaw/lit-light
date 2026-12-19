import { PLACEHOLDER_RE, type Placeholder } from './schema'

export type LetterVars = Record<Placeholder, string>

const MONTHS = [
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

/** `2026-12-19` → `19 Desember 2026`; kosong atau tak sah → ''. */
export function formatLongDate(ymd: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd ?? '')
  if (!m) return ''
  const month = MONTHS[Number(m[2]) - 1]
  return month ? `${Number(m[3])} ${month} ${m[1]}` : ''
}

/** Ganti `{{penanda}}` dengan nilainya; yang kosong/tak dikenal jadi ''. */
export function fillTemplate(text: string, vars: LetterVars): string {
  return text.replace(PLACEHOLDER_RE, (_, k: string) => vars[k as Placeholder] ?? '')
}

/** Penanda yang dipakai teks tetapi datanya masih kosong (untuk peringatan sebelum cetak). */
export function emptyPlaceholders(text: string, vars: LetterVars): Placeholder[] {
  const used = new Set([...text.matchAll(PLACEHOLDER_RE)].map((m) => m[1] as Placeholder))
  return [...used].filter((k) => !vars[k]).sort()
}

/** Paragraf dipisah baris kosong. */
export const paragraphs = (text: string): string[] =>
  text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
