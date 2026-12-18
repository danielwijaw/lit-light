import { weekContentSchema, type WeekContent, type WeekService } from './content'
import { ANNOUNCEMENT_SLOTS, SERVICE_SLOTS } from './form'

// Langkah wizard "Siapkan Minggu" (docs/design.md §5b, kanvas SiapkanMinggu). Hanya langkah bertanda `saves`
// menyimpan isian. Petugas hanya menampilkan jadwal dari penatalayanan; Renungan dan Pokok doa punya halaman
// kelola sendiri (D-33), jadi langkahnya berupa kartu pengantar.
export const WIZARD_STEPS = [
  {
    n: 1,
    title: 'Tema dan firman',
    ask: 'Apa tema dan firman Minggu ini?',
    saves: true,
    hint: 'Nama minggu, ibadah dan jamnya, tema, ayat, dan pengkhotbah.',
  },
  {
    n: 2,
    title: 'Lagu',
    ask: 'Lagu apa saja Minggu ini?',
    saves: true,
    hint: 'Cukup judul atau nomor buku lagu. Lirik tidak perlu, jemaat akan bersiap dari daftar ini.',
  },
  {
    n: 3,
    title: 'Petugas',
    ask: 'Siapa yang bertugas Minggu ini?',
    saves: false,
    hint: 'Diambil otomatis dari jadwal penatalayanan.',
  },
  {
    n: 4,
    title: 'Pengumuman dan kabar',
    ask: 'Ada kabar apa untuk jemaat?',
    saves: true,
    hint: 'Pengumuman, sukacita, dan dukacita.',
  },
  {
    n: 5,
    title: 'Renungan',
    ask: 'Renungan untuk pekan ini',
    saves: false,
    hint: 'Renungan harian ditulis di halamannya sendiri.',
  },
  {
    n: 6,
    title: 'Pokok doa',
    ask: 'Pokok doa untuk pekan ini',
    saves: false,
    hint: 'Pokok doa dikelola di halaman Doa. Setelah itu minggu ini siap diterbitkan.',
  },
] as const
export const LAST_STEP = WIZARD_STEPS.length
/** Apakah langkah ini menyimpan isian ke draf. */
export const savesStep = (step: number) => WIZARD_STEPS[step - 1]?.saves === true

export function clampStep(raw: unknown): number {
  const n = Number(raw)
  return Number.isInteger(n) && n >= 1 && n <= LAST_STEP ? n : 1
}

const EMPTY_SERVICE: WeekService = {
  label: '',
  time: '09:30',
  theme: '',
  scriptureRef: '',
  preacher: '',
  livestreamUrl: '',
  songs: [],
}

/**
 * Terapkan isian satu langkah ke isi minggu. Hasil divalidasi utuh; `null` bila ada isian yang belum tepat
 * (draf lama tidak diubah). Langkah lain tidak tersentuh, jadi bisa disimpan setengah jalan.
 */
export function applyStep(content: WeekContent, step: number, fd: FormData): WeekContent | null {
  const get = (name: string) => {
    const v = fd.get(name)
    return typeof v === 'string' ? v : ''
  }
  // Kolom yang tidak dikirim formulir ini tidak mengosongkan isian lama.
  const keep = (name: string, old: string) => (fd.has(name) ? get(name) : old)
  let next: WeekContent = content

  if (step === 1) {
    const services: WeekService[] = []
    for (let i = 0; i < SERVICE_SLOTS; i++) {
      const label = get(`s${i}_label`).trim()
      if (!label) continue
      const old = content.services[i] ?? EMPTY_SERVICE
      services.push({
        ...old,
        label,
        time: get(`s${i}_time`),
        theme: keep(`s${i}_theme`, old.theme),
        scriptureRef: keep(`s${i}_scripture`, old.scriptureRef),
        preacher: keep(`s${i}_preacher`, old.preacher),
      })
    }
    next = { ...content, liturgicalName: get('liturgicalName'), services }
  } else if (step === 2) {
    next = {
      ...content,
      services: content.services.map((s, i) => ({
        ...s,
        songs: fd
          .getAll(`s${i}_song`)
          .map((l) => String(l).trim())
          .filter(Boolean),
        livestreamUrl: get(`s${i}_live`).trim(),
      })),
    }
  } else if (step === 4) {
    const announcements = []
    for (let i = 0; i < ANNOUNCEMENT_SLOTS; i++) {
      const text = get(`a${i}_text`).trim()
      if (text) announcements.push({ kind: get(`a${i}_kind`) as 'umum', text })
    }
    next = { ...content, announcements }
  }

  const parsed = weekContentSchema.safeParse(next)
  return parsed.success ? parsed.data : null
}
