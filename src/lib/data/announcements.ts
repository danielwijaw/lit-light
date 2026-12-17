import { randomUUID } from 'node:crypto'
import type { Announcement, AnnouncementInput, Kind } from '@/lib/announcements/schema'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { jakartaDate } from '@/lib/weeks/content'

// Mode mock: di memori, satu pengumuman demo (fiktif) yang tampil hari ini.
const mock: Announcement[] = []
let seeded = false

function ensureSeed() {
  if (seeded) return
  seeded = true
  const today = jakartaDate(new Date())
  mock.push({
    id: '00000000-0000-4000-8000-0000000000a1',
    branchId: null,
    kind: 'umum',
    title: 'Bersih-bersih gereja',
    body: 'Contoh pengumuman fiktif untuk demo. Mari kerja bakti bersama setelah ibadah.',
    startsOn: today,
    endsOn: today,
    status: 'terbit',
    familyConsent: false,
  })
}

/** Hanya untuk tes. */
export function resetMockAnnouncements() {
  mock.length = 0
  seeded = false
}

/** Isi tanpa `scope` (cakupan ditentukan pemanggil dari izin, bukan formulir). */
const content = (i: AnnouncementInput): Omit<Announcement, 'id' | 'branchId'> => ({
  kind: i.kind,
  title: i.title,
  body: i.body,
  startsOn: i.startsOn,
  endsOn: i.endsOn,
  status: i.status,
  familyConsent: i.familyConsent,
})

const dateText = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v))
const toAnnouncement = (r: Record<string, unknown>): Announcement => ({
  id: String(r.id),
  branchId: r.branch_id === null ? null : String(r.branch_id),
  kind: String(r.kind) as Kind,
  title: String(r.title),
  body: String(r.body),
  startsOn: dateText(r.starts_on),
  endsOn: dateText(r.ends_on),
  status: r.status === 'terbit' ? 'terbit' : 'draf',
  familyConsent: r.family_consent === true,
})
const COLUMNS = `id, branch_id, kind, title, body, starts_on::text AS starts_on, ends_on::text AS ends_on, status, family_consent`

const byStart = (a: Announcement, b: Announcement) =>
  b.startsOn.localeCompare(a.startsOn) || a.title.localeCompare(b.title)

/** Untuk pengurus: milik cabang itu + seluruh gereja, periode terbaru dulu (maks. 200). Pemanggil memeriksa izin. */
export async function listAnnouncements(branchId: string): Promise<Announcement[]> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return mock
      .filter((a) => a.branchId === null || a.branchId === branchId)
      .sort(byStart)
      .slice(0, 200)
  }
  const r = await getPool().query(
    `SELECT ${COLUMNS} FROM announcements WHERE branch_id IS NULL OR branch_id = $1
      ORDER BY starts_on DESC, title, id LIMIT 200`,
    [branchId],
  )
  return r.rows.map(toAnnouncement)
}

export async function getAnnouncement(id: string): Promise<Announcement | null> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const a = mock.find((x) => x.id === id)
    return a ? { ...a } : null
  }
  const r = await getPool().query(`SELECT ${COLUMNS} FROM announcements WHERE id = $1`, [id])
  return r.rows[0] ? toAnnouncement(r.rows[0]) : null
}

/** `branchId` null = seluruh gereja. Pemanggil wajib sudah memeriksa izin untuk cabang itu. */
export async function createAnnouncement(
  branchId: string | null,
  input: AnnouncementInput,
): Promise<string> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const id = randomUUID()
    mock.push({ id, branchId, ...content(input) })
    return id
  }
  const r = await getPool().query(
    `INSERT INTO announcements (branch_id, kind, title, body, starts_on, ends_on, status, family_consent)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [
      branchId,
      input.kind,
      input.title,
      input.body,
      input.startsOn,
      input.endsOn,
      input.status,
      input.familyConsent,
    ],
  )
  return String(r.rows[0].id)
}

/** Ubah isi (cakupan cabang tidak berubah). */
export async function updateAnnouncement(id: string, input: AnnouncementInput): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const a = mock.find((x) => x.id === id)
    if (!a) return false
    Object.assign(a, content(input))
    return true
  }
  const r = await getPool().query(
    `UPDATE announcements SET kind = $2, title = $3, body = $4, starts_on = $5, ends_on = $6,
            status = $7, family_consent = $8, updated_at = now()
      WHERE id = $1 RETURNING id`,
    [
      id,
      input.kind,
      input.title,
      input.body,
      input.startsOn,
      input.endsOn,
      input.status,
      input.familyConsent,
    ],
  )
  return r.rows.length > 0
}

export async function deleteAnnouncement(id: string): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const i = mock.findIndex((x) => x.id === id)
    if (i < 0) return false
    mock.splice(i, 1)
    return true
  }
  const r = await getPool().query('DELETE FROM announcements WHERE id = $1 RETURNING id', [id])
  return r.rows.length > 0
}

/**
 * Yang tampil untuk publik hari ini: terbit, periode mencakup `today`, cabang sendiri atau seluruh gereja;
 * kabar sukacita/dukacita hanya bila keluarga mengizinkan.
 */
export async function listActiveAnnouncements(
  branchId: string | null,
  today: string,
  limit = 50,
): Promise<Announcement[]> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return mock
      .filter(
        (a) =>
          a.status === 'terbit' &&
          a.startsOn <= today &&
          a.endsOn >= today &&
          (a.kind === 'umum' || a.familyConsent) &&
          (a.branchId === null || a.branchId === branchId),
      )
      .sort(byStart)
      .slice(0, limit)
  }
  const r = await getPool().query(
    `SELECT ${COLUMNS} FROM announcements
      WHERE status = 'terbit' AND starts_on <= $2 AND ends_on >= $2
        AND (kind = 'umum' OR family_consent) AND (branch_id IS NULL OR branch_id = $1)
      ORDER BY starts_on DESC, title, id LIMIT $3`,
    [branchId, today, limit],
  )
  return r.rows.map(toAnnouncement)
}
