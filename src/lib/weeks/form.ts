import { weekContentSchema, type WeekContent } from './content'

export const SERVICE_SLOTS = 3
export const ANNOUNCEMENT_SLOTS = 5

const field = (fd: FormData, name: string) => {
  const v = fd.get(name)
  return typeof v === 'string' ? v : ''
}

/** Formulir "Siapkan Minggu" → isi minggu tervalidasi. Baris kosong dibuang; hasil tidak valid → `null`. */
export function parseWeekForm(fd: FormData): WeekContent | null {
  const services = []
  for (let i = 0; i < SERVICE_SLOTS; i++) {
    const label = field(fd, `s${i}_label`).trim()
    if (!label) continue
    services.push({
      label,
      time: field(fd, `s${i}_time`),
      theme: field(fd, `s${i}_theme`),
      scriptureRef: field(fd, `s${i}_scripture`),
      preacher: field(fd, `s${i}_preacher`),
      livestreamUrl: field(fd, `s${i}_live`).trim(),
      songs: field(fd, `s${i}_songs`)
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    })
  }

  const announcements = []
  for (let i = 0; i < ANNOUNCEMENT_SLOTS; i++) {
    const text = field(fd, `a${i}_text`).trim()
    if (text) announcements.push({ kind: field(fd, `a${i}_kind`), text })
  }

  const parsed = weekContentSchema.safeParse({
    liturgicalName: field(fd, 'liturgicalName'),
    services,
    announcements,
  })
  return parsed.success ? parsed.data : null
}

type Routine = { dayOfWeek: number; startTime: string; label: string }

/**
 * Nilai awal formulir (spec §4.0 "terisi dari minggu lalu"): draf minggu ini → minggu lalu (hanya
 * kerangka: nama, jam, pembicara; tema/ayat/lagu/kabar dikosongkan) → jadwal ibadah hari Minggu.
 */
export function initialContent(
  current: WeekContent | null,
  previous: WeekContent | null,
  routine: Routine[],
): WeekContent {
  if (current) return current
  if (previous) {
    return {
      liturgicalName: '',
      announcements: [],
      manualPages: [],
      services: previous.services.map((s) => ({
        ...s,
        theme: '',
        scriptureRef: '',
        songs: [],
      })),
    }
  }
  const sunday = routine
    .filter((t) => t.dayOfWeek === 0)
    .slice(0, SERVICE_SLOTS)
    .map((t) => ({
      label: t.label,
      time: t.startTime,
      theme: '',
      scriptureRef: '',
      preacher: '',
      livestreamUrl: '',
      songs: [],
    }))
  return { liturgicalName: '', services: sunday, announcements: [], manualPages: [] }
}
