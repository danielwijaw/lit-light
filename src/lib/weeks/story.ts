import { jam, type ManualPage, type WeekContent } from './content'

/** Halaman story warta 9:16 (kanvas Warta): beberapa kartu per halaman, kartu kosong dilewati. */
export type StoryRow = { a: string; b?: string }
export type StorySection = {
  layout: 'table' | 'list' | 'split'
  tone: 'light' | 'dark'
  title: string
  rows: StoryRow[]
  note?: string
}
/** Halaman manual (D-66) sebagai story: judul, foto opsional (sudah WebP di penyimpanan), dan sepotong teks. */
export type StoryManual = {
  title: string
  body: string
  image: { mediaId: string; width: number; height: number } | null
}
export type StoryPage = { sections: StorySection[]; manual?: StoryManual }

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

// Batas huruf per halaman story 9:16 (font 36px di kanvas 1080×1920): foto memakan ruang, jadi teksnya lebih pendek.
const BODY_WITH_IMAGE = 450
const BODY_PLAIN = 1100

/** Potong di batas kata terakhir sebelum `max`; tanpa spasi → potong paksa. */
function chunk(body: string, max: number): [string, string] {
  if (body.length <= max) return [body, '']
  const at = body.lastIndexOf(' ', max)
  const cut = at > max / 2 ? at : max
  return [body.slice(0, cut).trimEnd(), body.slice(cut).trimStart()]
}

/**
 * Setiap halaman manual jadi satu atau beberapa halaman story: foto hanya di halaman pertama; teks panjang
 * dilanjutkan di halaman berikutnya (judul diberi "(lanjutan)"), tidak dipotong diam-diam.
 */
export function manualStoryPages(pages: ManualPage[]): StoryPage[] {
  const out: StoryPage[] = []
  for (const m of pages) {
    const image = m.image
      ? { mediaId: m.image.mediaId, width: m.image.width, height: m.image.height }
      : null
    let [body, rest] = chunk(m.body, image ? BODY_WITH_IMAGE : BODY_PLAIN)
    out.push({ sections: [], manual: { title: m.title, body, image } })
    while (rest) {
      ;[body, rest] = chunk(rest, BODY_PLAIN)
      out.push({
        sections: [],
        manual: { title: `${m.title} (lanjutan)`, body, image: null },
      })
    }
  }
  return out
}

/** Semua halaman story warta: kartu otomatis dulu, lalu halaman manual. Satu-satunya tempat urutan ini ditentukan. */
export function storyPages(week: WeekContent, extra: Parameters<typeof storySections>[1] = {}) {
  return [...paginate(storySections(week, extra)), ...manualStoryPages(week.manualPages)]
}

// Foto di kartu story: lebar kartu (1080 - 2×80 padding - 2×48 isi) dan tinggi maksimum agar teks tetap muat.
export const STORY_PHOTO_W = 824
const STORY_PHOTO_MAX_H = 760

/** Ukuran tampil foto di kartu story (proporsi asli, tinggi dibatasi; kelebihan dipotong `cover`). */
export function storyPhotoSize(img: { width: number; height: number }) {
  return {
    width: STORY_PHOTO_W,
    height: Math.min(STORY_PHOTO_MAX_H, Math.round((STORY_PHOTO_W * img.height) / img.width)),
  }
}
