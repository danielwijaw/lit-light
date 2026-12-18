import { jam, sundayLabel, type WeekContent } from './content'

/** `tag` = penanda kategori di pojok kanan atas layar tayang (kanvas Tayang). */
export type Slide = { kicker: string; title: string; lines: string[]; tag: string }

/** Slide pengumuman untuk mode tayang (proyektor sebelum ibadah). Hanya isi yang sudah terbit. */
export function buildSlides(
  churchName: string,
  startsOn: string,
  week: WeekContent,
  roster: { roleName: string; names: string[] }[] = [],
): Slide[] {
  const slides: Slide[] = [
    {
      kicker: sundayLabel(startsOn),
      title: week.liturgicalName || churchName,
      lines: [],
      tag: 'Minggu Ini',
    },
  ]

  for (const s of week.services) {
    const lines = [s.theme, [s.scriptureRef, s.preacher].filter(Boolean).join(' · ')].filter(
      Boolean,
    )
    if (s.songs.length) lines.push(`Lagu: ${s.songs.join(', ')}`)
    slides.push({ kicker: `Pukul ${jam(s.time)}`, title: s.label, lines, tag: 'Ibadah' })
  }

  if (roster.length)
    slides.push({
      kicker: 'Petugas',
      title: 'Petugas pelayanan',
      lines: roster.map((r) => `${r.roleName}: ${r.names.join(', ')}`),
      tag: 'Petugas',
    })

  for (const a of week.announcements) {
    const kicker =
      a.kind === 'sukacita' ? 'Sukacita' : a.kind === 'dukacita' ? 'Dukacita' : 'Pengumuman'
    slides.push({ kicker, title: a.text, lines: [], tag: 'Kabar jemaat' })
  }
  return slides
}

/** Indeks slide berikutnya/sebelumnya, berputar. */
export function stepIndex(index: number, count: number, direction: 1 | -1): number {
  return (index + direction + count) % count
}

/** Tombol keyboard pengendali tayang → arah; tombol lain diabaikan. */
export function keyDirection(key: string): 1 | -1 | null {
  if (key === 'ArrowRight' || key === ' ') return 1
  if (key === 'ArrowLeft') return -1
  return null
}
