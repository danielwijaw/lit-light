import { jam, sundayLabel, type WeekContent } from './content'

export type Slide = { kicker: string; title: string; lines: string[] }

/** Slide pengumuman untuk mode tayang (proyektor sebelum ibadah). Hanya isi yang sudah terbit. */
export function buildSlides(
  churchName: string,
  startsOn: string,
  week: WeekContent,
  roster: { roleName: string; names: string[] }[] = [],
): Slide[] {
  const slides: Slide[] = [
    {
      kicker: churchName,
      title: sundayLabel(startsOn),
      lines: week.liturgicalName ? [week.liturgicalName] : [],
    },
  ]

  for (const s of week.services) {
    const lines = [s.theme, [s.scriptureRef, s.preacher].filter(Boolean).join(' · ')].filter(
      Boolean,
    )
    if (s.songs.length) lines.push(`Lagu: ${s.songs.join(', ')}`)
    slides.push({ kicker: `Pukul ${jam(s.time)}`, title: s.label, lines })
  }

  if (roster.length)
    slides.push({
      kicker: 'Petugas',
      title: 'Petugas pelayanan',
      lines: roster.map((r) => `${r.roleName}: ${r.names.join(', ')}`),
    })

  for (const a of week.announcements) {
    const kicker =
      a.kind === 'sukacita' ? 'Sukacita' : a.kind === 'dukacita' ? 'Dukacita' : 'Pengumuman'
    slides.push({ kicker, title: a.text, lines: [] })
  }
  return slides
}

const TGL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

/** Slide untuk gambar story warta: slide tayang + pokok doa + ulang tahun (semuanya sudah disaring izin). */
export function storySlides(
  churchName: string,
  startsOn: string,
  week: WeekContent,
  extra: {
    roster?: { roleName: string; names: string[] }[]
    prayers?: string[]
    birthdays?: { date: string; names: string[] }[]
  } = {},
): Slide[] {
  const slides = buildSlides(churchName, startsOn, week, extra.roster ?? [])
  if (extra.prayers?.length)
    slides.push({ kicker: 'Warta', title: 'Pokok doa', lines: extra.prayers })
  if (extra.birthdays?.length)
    slides.push({
      kicker: 'Warta',
      title: 'Ulang tahun minggu ini',
      lines: extra.birthdays.map(
        (b) => `${TGL.format(new Date(`${b.date}T00:00:00Z`))}: ${b.names.join(', ')}`,
      ),
    })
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
