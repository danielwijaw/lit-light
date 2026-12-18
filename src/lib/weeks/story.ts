import { jam, type WeekContent } from './content'

/** Halaman story warta 9:16 (kanvas Warta): beberapa kartu per halaman, kartu kosong dilewati. */
export type StoryRow = { a: string; b?: string }
export type StorySection = {
  layout: 'table' | 'list' | 'split'
  tone: 'light' | 'dark'
  title: string
  rows: StoryRow[]
  note?: string
}
export type StoryPage = { sections: StorySection[] }

const TGL_PENDEK = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
})
const PREFIX = { umum: '', sukacita: 'Sukacita: ', dukacita: 'Dukacita: ' } as const

/** Bobot halaman: baris + judul kartu. Batas ini kira-kira sama dengan satu halaman kanvas (6+2+2 baris). */
const PAGE_WEIGHT = 16

export function storySections(
  week: WeekContent,
  extra: {
    roster?: { roleName: string; names: string[] }[]
    prayers?: string[]
    birthdays?: { date: string; names: string[] }[]
  } = {},
): StorySection[] {
  const out: StorySection[] = []
  if (week.services.length)
    out.push({
      layout: 'list',
      tone: 'light',
      title: 'Ibadah minggu ini',
      rows: week.services.map((s) => ({
        a: `${jam(s.time)} · ${s.label}`,
        b: [s.theme, s.scriptureRef, s.preacher].filter(Boolean).join(' · ') || undefined,
      })),
    })
  if (extra.roster?.length)
    out.push({
      layout: 'table',
      tone: 'light',
      title: 'Penata layanan',
      rows: extra.roster.map((r) => ({ a: r.roleName, b: r.names.join(', ') })),
    })
  if (extra.birthdays?.length)
    out.push({
      layout: 'split',
      tone: 'dark',
      title: 'Selamat ulang tahun',
      rows: extra.birthdays.map((b) => ({
        a: TGL_PENDEK.format(new Date(`${b.date}T00:00:00Z`)),
        b: b.names.join(', '),
      })),
      note: 'Hanya jemaat yang setuju namanya ditampilkan.',
    })
  if (week.announcements.length)
    out.push({
      layout: 'list',
      tone: 'light',
      title: 'Pengumuman',
      rows: week.announcements.map((a) => ({ a: `${PREFIX[a.kind]}${a.text}` })),
    })
  if (extra.prayers?.length)
    out.push({
      layout: 'list',
      tone: 'light',
      title: 'Pokok doa',
      rows: extra.prayers.map((p) => ({ a: p })),
    })
  return out
}

/** Kelompokkan kartu ke halaman; kartu yang terlalu panjang mendapat halamannya sendiri. */
export function paginate(sections: StorySection[]): StoryPage[] {
  const pages: StoryPage[] = []
  let weight = 0
  for (const s of sections) {
    const w = s.rows.length + 2
    const last = pages.at(-1)
    if (last && weight + w <= PAGE_WEIGHT) {
      last.sections.push(s)
      weight += w
    } else {
      pages.push({ sections: [s] })
      weight = w
    }
  }
  return pages
}
