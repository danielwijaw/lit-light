import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import type { Sermon, SermonInput } from '@/lib/sermons/schema'

// Mode mock: di memori, satu khotbah demo (fiktif).
const mock: Sermon[] = []
let seeded = false

function ensureSeed() {
  if (seeded) return
  seeded = true
  mock.push({
    id: '00000000-0000-4000-8000-0000000000b1',
    branchId: DEMO_BRANCHES[0].id,
    title: 'Terang yang tidak padam',
    preachedOn: '2026-12-13',
    preacher: 'Pdt. Demo',
    verseRef: 'Yohanes 1:5',
    videoUrl: 'https://www.youtube.com/watch?v=demo',
    summary: 'Contoh ringkasan fiktif untuk demo. Terang tetap bersinar di tengah gelap.',
    status: 'terbit',
  })
}

/** Hanya untuk tes. */
export function resetMockSermons() {
  mock.length = 0
  seeded = false
}

const dateText = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v))
const toSermon = (r: Record<string, unknown>): Sermon => ({
  id: String(r.id),
  branchId: String(r.branch_id),
  title: String(r.title),
  preachedOn: dateText(r.preached_on),
  preacher: String(r.preacher),
  verseRef: String(r.verse_ref),
  videoUrl: String(r.video_url),
  summary: String(r.summary),
  status: r.status === 'terbit' ? 'terbit' : 'draf',
})
const COLUMNS = `id, branch_id, title, preached_on::text AS preached_on, preacher, verse_ref, video_url, summary, status`
const newest = (a: Sermon, b: Sermon) =>
  b.preachedOn.localeCompare(a.preachedOn) || a.title.localeCompare(b.title)

/** Untuk pengurus: khotbah cabang itu, terbaru dulu (maks. 200). Pemanggil memeriksa izin. */
export async function listSermons(branchId: string): Promise<Sermon[]> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return mock
      .filter((s) => s.branchId === branchId)
      .sort(newest)
      .slice(0, 200)
  }
  const r = await getPool().query(
    `SELECT ${COLUMNS} FROM sermons WHERE branch_id = $1 ORDER BY preached_on DESC, title, id LIMIT 200`,
    [branchId],
  )
  return r.rows.map(toSermon)
}

export async function getSermon(id: string): Promise<Sermon | null> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const s = mock.find((x) => x.id === id)
    return s ? { ...s } : null
  }
  const r = await getPool().query(`SELECT ${COLUMNS} FROM sermons WHERE id = $1`, [id])
  return r.rows[0] ? toSermon(r.rows[0]) : null
}

/** Pemanggil wajib sudah memeriksa izin untuk cabang itu. */
export async function createSermon(branchId: string, input: SermonInput): Promise<string> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const id = randomUUID()
    mock.push({ id, branchId, ...input })
    return id
  }
  const r = await getPool().query(
    `INSERT INTO sermons (branch_id, title, preached_on, preacher, verse_ref, video_url, summary, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [
      branchId,
      input.title,
      input.preachedOn,
      input.preacher,
      input.verseRef,
      input.videoUrl,
      input.summary,
      input.status,
    ],
  )
  return String(r.rows[0].id)
}

export async function updateSermon(id: string, input: SermonInput): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const s = mock.find((x) => x.id === id)
    if (!s) return false
    Object.assign(s, input)
    return true
  }
  const r = await getPool().query(
    `UPDATE sermons SET title = $2, preached_on = $3, preacher = $4, verse_ref = $5, video_url = $6,
            summary = $7, status = $8, updated_at = now()
      WHERE id = $1 RETURNING id`,
    [
      id,
      input.title,
      input.preachedOn,
      input.preacher,
      input.verseRef,
      input.videoUrl,
      input.summary,
      input.status,
    ],
  )
  return r.rows.length > 0
}

export async function deleteSermon(id: string): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const i = mock.findIndex((x) => x.id === id)
    if (i < 0) return false
    mock.splice(i, 1)
    return true
  }
  const r = await getPool().query('DELETE FROM sermons WHERE id = $1 RETURNING id', [id])
  return r.rows.length > 0
}

/** Khotbah terbit untuk publik, terbaru dulu. */
export async function listPublishedSermons(branchId: string | null, limit = 20): Promise<Sermon[]> {
  if (!branchId) return []
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return mock
      .filter((s) => s.status === 'terbit' && s.branchId === branchId)
      .sort(newest)
      .slice(0, limit)
  }
  const r = await getPool().query(
    `SELECT ${COLUMNS} FROM sermons WHERE branch_id = $1 AND status = 'terbit'
      ORDER BY preached_on DESC, title, id LIMIT $2`,
    [branchId, limit],
  )
  return r.rows.map(toSermon)
}
