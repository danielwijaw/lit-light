import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import type { CalendarEvent, EventInput } from '@/lib/calendar/events'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { addDays, jakartaDate } from '@/lib/weeks/content'

// Mode mock: di memori, diisi dua acara demo (fiktif) relatif terhadap hari ini.
const mock: CalendarEvent[] = []
let seeded = false

function ensureSeed() {
  if (seeded) return
  seeded = true
  const today = jakartaDate(new Date())
  mock.push(
    {
      id: '00000000-0000-4000-8000-0000000000e1',
      branchId: null,
      title: 'Doa Tengah Minggu',
      description: 'Doa bersama, terbuka untuk semua.',
      location: 'Ruang ibadah utama',
      startsOn: today,
      startTime: '19:00',
      endTime: '20:00',
      repeat: 'weekly',
      repeatUntil: null,
    },
    {
      id: '00000000-0000-4000-8000-0000000000e2',
      branchId: DEMO_BRANCHES[0].id,
      title: 'Bakti sosial akhir tahun',
      description: '',
      location: 'Aula gereja',
      startsOn: addDays(today, 10),
      startTime: '09:00',
      endTime: null,
      repeat: 'none',
      repeatUntil: null,
    },
  )
}

/** Hanya untuk tes. */
export function resetMockEvents() {
  mock.length = 0
  seeded = false
}

const dateText = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v))

/** Acara seluruh gereja + acara cabang itu. Kalender publik dan unduhan .ics membaca dari sini. */
export async function listEvents(branchId: string | null): Promise<CalendarEvent[]> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return mock.filter((e) => e.branchId === null || e.branchId === branchId)
  }
  const r = await getPool().query(
    `SELECT id, branch_id, title, description, location, starts_on::text AS starts_on,
            to_char(start_time, 'HH24:MI') AS start_time, to_char(end_time, 'HH24:MI') AS end_time,
            repeat, repeat_until::text AS repeat_until
       FROM events WHERE branch_id IS NULL OR branch_id = $1 ORDER BY starts_on, start_time, id`,
    [branchId],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    branchId: x.branch_id === null ? null : String(x.branch_id),
    title: String(x.title),
    description: String(x.description),
    location: String(x.location),
    startsOn: dateText(x.starts_on),
    startTime: String(x.start_time),
    endTime: x.end_time ? String(x.end_time) : null,
    repeat: x.repeat === 'weekly' ? 'weekly' : 'none',
    repeatUntil: x.repeat_until ? dateText(x.repeat_until) : null,
  }))
}

/** `branchId` null = seluruh gereja. Pemanggil wajib sudah memeriksa izin untuk cabang itu. */
export async function createEvent(branchId: string | null, input: EventInput): Promise<string> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const id = randomUUID()
    mock.push({
      id,
      branchId,
      title: input.title,
      description: input.description,
      location: input.location,
      startsOn: input.startsOn,
      startTime: input.startTime,
      endTime: input.endTime,
      repeat: input.repeat,
      repeatUntil: input.repeatUntil,
    })
    return id
  }
  const r = await getPool().query(
    `INSERT INTO events (branch_id, title, description, location, starts_on, start_time, end_time, repeat, repeat_until)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [
      branchId,
      input.title,
      input.description,
      input.location,
      input.startsOn,
      input.startTime,
      input.endTime,
      input.repeat,
      input.repeatUntil,
    ],
  )
  return String(r.rows[0].id)
}

/** Cabang pemilik acara, atau `undefined` bila tidak ada (null = seluruh gereja). Untuk otorisasi sebelum hapus. */
export async function getEventBranch(id: string): Promise<string | null | undefined> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return mock.find((e) => e.id === id)?.branchId
  }
  const r = await getPool().query('SELECT branch_id FROM events WHERE id = $1', [id])
  if (!r.rows[0]) return undefined
  return r.rows[0].branch_id === null ? null : String(r.rows[0].branch_id)
}

export async function deleteEvent(id: string): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const i = mock.findIndex((e) => e.id === id)
    if (i < 0) return false
    mock.splice(i, 1)
    return true
  }
  const r = await getPool().query('DELETE FROM events WHERE id = $1 RETURNING id', [id])
  return r.rows.length > 0
}
