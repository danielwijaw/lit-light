/** Suara Bahasa Indonesia di perangkat (Web Speech API, tanpa server). */
export const pickIndonesianVoice = <T extends { lang: string }>(voices: readonly T[]): T | null =>
  voices.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith('id')) ?? null

/** Teks yang dibacakan: judul, ayat, isi. */
export function speechText(d: {
  title: string
  verseRef: string
  verseQuote: string
  body: string
  author: string
  prayer?: string
}): string {
  return [
    d.title,
    d.verseRef && `${d.verseRef}. ${d.verseQuote}`,
    d.body,
    d.prayer && `Doa hari ini. ${d.prayer}`,
    d.author && `Oleh ${d.author}.`,
  ]
    .filter(Boolean)
    .join('\n\n')
}
