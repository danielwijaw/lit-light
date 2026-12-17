import { z } from 'zod'
import { addDays } from '@/lib/weeks/content'

export type CalendarEvent = {
  id: string
  branchId: string | null
  title: string
  description: string
  location: string
  startsOn: string // YYYY-MM-DD (WIB)
  startTime: string // HH:MM
  endTime: string | null
  repeat: 'none' | 'weekly'
  repeatUntil: string | null
}
export type Occurrence = { event: CalendarEvent; date: string }

const ymd = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) =>
      !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) &&
      new Date(`${v}T00:00:00Z`).toISOString().startsWith(v),
    'tanggal tidak ada',
  )
const hm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'format jam HH:MM')

// Teks bebas dibatasi panjangnya (AGENTS.md §4).
export const eventInputSchema = z
  .object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500),
    location: z.string().trim().max(120),
    startsOn: ymd,
    startTime: hm,
    endTime: z.union([z.literal(''), hm]).transform((v) => v || null),
    repeat: z.enum(['none', 'weekly']),
    repeatUntil: z.union([z.literal(''), ymd]).transform((v) => v || null),
    scope: z.enum(['church', 'branch']),
  })
  .refine((e) => !e.endTime || e.endTime > e.startTime, {
    path: ['endTime'],
    message: 'jam selesai harus setelah jam mulai',
  })
  .refine((e) => !e.repeatUntil || (e.repeat === 'weekly' && e.repeatUntil >= e.startsOn), {
    path: ['repeatUntil'],
    message: 'batas ulang hanya untuk acara mingguan dan tidak boleh sebelum tanggal mulai',
  })
export type EventInput = z.infer<typeof eventInputSchema>

const DAY = 86_400_000
const dayNumber = (d: string) => Math.floor(Date.parse(`${d}T00:00:00Z`) / DAY)

/** Kejadian acara pada rentang [from, to] (inklusif), terurut menurut tanggal lalu jam. */
export function occurrences(events: CalendarEvent[], from: string, to: string): Occurrence[] {
  const out: Occurrence[] = []
  for (const event of events) {
    if (event.repeat === 'none') {
      if (event.startsOn >= from && event.startsOn <= to) out.push({ event, date: event.startsOn })
      continue
    }
    // mulai dari kejadian pertama yang >= from, selaras mingguan dengan startsOn
    const offset = Math.max(0, dayNumber(from) - dayNumber(event.startsOn))
    const first = addDays(event.startsOn, Math.ceil(offset / 7) * 7)
    for (let d = first; d <= to; d = addDays(d, 7)) {
      if (event.repeatUntil && d > event.repeatUntil) break
      out.push({ event, date: d })
    }
  }
  return out.sort(
    (a, b) => a.date.localeCompare(b.date) || a.event.startTime.localeCompare(b.event.startTime),
  )
}

// ---- iCalendar (RFC 5545) ----

const escapeText = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Lipat baris > 75 oktet (UTF-8), sambungan diawali satu spasi. */
export function foldLine(line: string): string {
  const parts: string[] = []
  let current = ''
  let bytes = 0
  let limit = 75
  for (const ch of line) {
    const size = Buffer.byteLength(ch)
    if (bytes + size > limit) {
      parts.push(current)
      current = ''
      bytes = 0
      limit = 74 // spasi awal ikut dihitung
    }
    current += ch
    bytes += size
  }
  parts.push(current)
  return parts.join('\r\n ')
}

const WIB_OFFSET = '+07:00'
const stampOf = (ms: number) =>
  new Date(ms)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
const wibMs = (date: string, time: string) => Date.parse(`${date}T${time}:00${WIB_OFFSET}`)

/** Waktu dinding WIB → `YYYYMMDDTHHMMSSZ` (UTC). */
export function toUtcStamp(date: string, time: string): string {
  return stampOf(wibMs(date, time))
}

function vevent(e: CalendarEvent, stamp: string): string[] {
  const start = toUtcStamp(e.startsOn, e.startTime)
  // tanpa jam selesai: anggap satu jam
  const end = e.endTime
    ? toUtcStamp(e.startsOn, e.endTime)
    : stampOf(wibMs(e.startsOn, e.startTime) + 3_600_000)
  const lines = [
    'BEGIN:VEVENT',
    `UID:${e.id}@litlight`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeText(e.title)}`,
  ]
  if (e.location) lines.push(`LOCATION:${escapeText(e.location)}`)
  if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`)
  if (e.repeat === 'weekly') {
    lines.push(
      e.repeatUntil
        ? `RRULE:FREQ=WEEKLY;UNTIL=${toUtcStamp(e.repeatUntil, '23:59')}`
        : 'RRULE:FREQ=WEEKLY',
    )
  }
  lines.push('END:VEVENT')
  return lines
}

/** Berkas .ics untuk beberapa acara (pengulangan memakai RRULE, bukan diurai satu-satu). */
export function buildIcs(calendarName: string, events: CalendarEvent[], now = new Date()): string {
  const stamp = stampOf(now.getTime())
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lit Light//Kalender//ID',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeText(calendarName)}`,
    ...events.flatMap((e) => vevent(e, stamp)),
    'END:VCALENDAR',
  ]
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const BULAN = [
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

/** "Rabu, 23 Desember 2026" dari tanggal WIB. */
export function dayLabel(date: string): string {
  const d = new Date(`${date}T00:00:00Z`)
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

/** Pilih acara untuk unduhan: satu (bila `id` ada) atau semua. `null` bila id tidak ditemukan. */
export function selectEvents(events: CalendarEvent[], id: string | null): CalendarEvent[] | null {
  if (id === null) return events
  const found = events.find((e) => e.id === id)
  return found ? [found] : null
}
