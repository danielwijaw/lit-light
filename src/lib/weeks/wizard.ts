import { weekContentSchema, type WeekContent, type WeekService } from './content'
import { ANNOUNCEMENT_SLOTS, SERVICE_SLOTS } from './form'

// Langkah wizard "Siapkan Minggu" (docs/design.md §5b). Langkah petugas hanya menampilkan jadwal dari penatalayanan
// (tidak menyimpan isian). Renungan dan pokok doa punya halaman sendiri, belum jadi langkah.
export const WIZARD_STEPS = [
  { n: 1, title: 'Ibadah minggu ini', hint: 'Nama minggu, nama ibadah, dan jamnya.' },
  { n: 2, title: 'Tema, ayat, dan pengkhotbah', hint: 'Untuk tiap ibadah.' },
  { n: 3, title: 'Lagu dan ikut dari rumah', hint: 'Nomor atau judul lagu, satu per baris.' },
  { n: 4, title: 'Kabar jemaat', hint: 'Pengumuman, sukacita, dan dukacita.' },
  { n: 5, title: 'Petugas', hint: 'Diambil otomatis dari jadwal penatalayanan.' },
  { n: 6, title: 'Pratinjau dan terbitkan', hint: 'Lihat seperti di HP jemaat.' },
] as const
export const LAST_STEP = WIZARD_STEPS.length
/** Langkah yang menyimpan isian (langkah terakhir hanya pratinjau). */
export const FIELD_STEPS = LAST_STEP - 1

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
  let next: WeekContent = content

  if (step === 1) {
    const services: WeekService[] = []
    for (let i = 0; i < SERVICE_SLOTS; i++) {
      const label = get(`s${i}_label`).trim()
      if (label)
        services.push({ ...(content.services[i] ?? EMPTY_SERVICE), label, time: get(`s${i}_time`) })
    }
    next = { ...content, liturgicalName: get('liturgicalName'), services }
  } else if (step === 2) {
    next = {
      ...content,
      services: content.services.map((s, i) => ({
        ...s,
        theme: get(`s${i}_theme`),
        scriptureRef: get(`s${i}_scripture`),
        preacher: get(`s${i}_preacher`),
      })),
    }
  } else if (step === 3) {
    next = {
      ...content,
      services: content.services.map((s, i) => ({
        ...s,
        songs: get(`s${i}_songs`)
          .split('\n')
          .map((l) => l.trim())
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
