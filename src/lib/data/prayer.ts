import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { getRetention } from '@/lib/data/retention'
import {
  PRAYER_THROTTLE_PER_MINUTE,
  type PrayerInput,
  type PrayerStatus,
} from '@/lib/prayer/schema'

export type PrayerRow = {
  id: string
  body: string
  name: string | null
  wa: string
  shareInBulletin: boolean
  bulletinText: string | null
  status: PrayerStatus
  createdAt: string
}

// Mode mock: di memori. Isi permohonan doa tidak pernah di-log.
type MockPrayer = PrayerRow & { branchId: string; purgeAfter: number }
const mock: MockPrayer[] = []

/** Hanya untuk tes. */
export function resetMockPrayer() {
  mock.length = 0
}

const addMonths = (from: Date, n: number) => {
  const d = new Date(from)
  d.setUTCMonth(d.getUTCMonth() + n)
  return d
}
const addDays = (from: Date, n: number) => new Date(from.getTime() + n * 86_400_000)

/** Simpan permohonan doa publik. `throttled` bila cabang itu menerima terlalu banyak dalam semenit. */
export async function createPrayer(
  branchId: string,
  input: PrayerInput,
  now = new Date(),
): Promise<'ok' | 'throttled'> {
  const purgeAfter = addMonths(now, (await getRetention(branchId)).prayerOpenMonths)
  if (getEnv().USE_MOCK_DATA) {
    const recent = mock.filter(
      (p) => p.branchId === branchId && now.getTime() - Date.parse(p.createdAt) < 60_000,
    )
    if (recent.length >= PRAYER_THROTTLE_PER_MINUTE) return 'throttled'
    mock.push({
      id: randomUUID(),
      branchId,
      body: input.body,
      name: input.name,
      wa: input.wa,
      shareInBulletin: input.shareInBulletin,
      bulletinText: null,
      status: 'baru',
      createdAt: now.toISOString(),
      purgeAfter: purgeAfter.getTime(),
    })
    return 'ok'
  }
  const pool = getPool()
  const recent = await pool.query(
    `SELECT count(*)::int AS n FROM prayer_requests WHERE branch_id = $1 AND created_at > $2::timestamptz - interval '1 minute'`,
    [branchId, now.toISOString()],
  )
  if (Number(recent.rows[0].n) >= PRAYER_THROTTLE_PER_MINUTE) return 'throttled'
  await pool.query(
    `INSERT INTO prayer_requests (branch_id, body, name, wa, share_in_bulletin, consent_at, created_at, purge_after)
     VALUES ($1, $2, $3, NULLIF($4, ''), $5, $6, $6, $7)`,
    [
      branchId,
      input.body,
      input.name,
      input.wa,
      input.shareInBulletin,
      now.toISOString(),
      purgeAfter.toISOString(),
    ],
  )
  return 'ok'
}

/** Permohonan yang belum ditutup, terlama dulu. Pemanggil wajib sudah memeriksa `prayer.read`. */
export async function listOpenPrayer(branchId: string): Promise<PrayerRow[]> {
  if (getEnv().USE_MOCK_DATA) {
    return mock
      .filter((p) => p.branchId === branchId && p.status !== 'ditutup')
      .map((p) => ({
        id: p.id,
        body: p.body,
        name: p.name,
        wa: p.wa,
        shareInBulletin: p.shareInBulletin,
        bulletinText: p.bulletinText,
        status: p.status,
        createdAt: p.createdAt,
      }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }
  const r = await getPool().query(
    `SELECT id, body, name, wa, share_in_bulletin, bulletin_text, status, created_at FROM prayer_requests
      WHERE branch_id = $1 AND status <> 'ditutup' ORDER BY created_at, id`,
    [branchId],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    body: String(x.body),
    name: x.name ? String(x.name) : null,
    wa: x.wa ? String(x.wa) : '',
    shareInBulletin: x.share_in_bulletin === true,
    bulletinText: x.bulletin_text ? String(x.bulletin_text) : null,
    status: x.status as PrayerStatus,
    createdAt: new Date(x.created_at as string | Date).toISOString(),
  }))
}

/** Ubah status di cabang itu. Menutup mempercepat penghapusan otomatis menjadi 90 hari. `false` bila tak ditemukan. */
export async function setPrayerStatus(
  branchId: string,
  id: string,
  status: PrayerStatus,
  now = new Date(),
): Promise<boolean> {
  const closing = status === 'ditutup'
  const purgeAfter = addDays(now, (await getRetention(branchId)).prayerClosedDays)
  if (getEnv().USE_MOCK_DATA) {
    const p = mock.find((x) => x.id === id && x.branchId === branchId)
    if (!p) return false
    p.status = status
    if (closing) p.purgeAfter = Math.min(p.purgeAfter, purgeAfter.getTime())
    return true
  }
  const r = await getPool().query(
    `UPDATE prayer_requests SET status = $3,
            closed_at = CASE WHEN $4 THEN $5::timestamptz ELSE closed_at END,
            purge_after = CASE WHEN $4 THEN LEAST(purge_after, $6::timestamptz) ELSE purge_after END
      WHERE id = $1 AND branch_id = $2 RETURNING id`,
    [id, branchId, status, closing, now.toISOString(), purgeAfter.toISOString()],
  )
  return r.rows.length > 0
}

/** Hapus sekarang (minimisasi data). `false` bila tak ditemukan di cabang itu. */
export async function deletePrayer(branchId: string, id: string): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    const i = mock.findIndex((x) => x.id === id && x.branchId === branchId)
    if (i < 0) return false
    mock.splice(i, 1)
    return true
  }
  const r = await getPool().query(
    'DELETE FROM prayer_requests WHERE id = $1 AND branch_id = $2 RETURNING id',
    [id, branchId],
  )
  return r.rows.length > 0
}

/** Hapus permohonan yang lewat masa simpan. Dipanggil job terjadwal (menunggu keputusan hosting). */
export async function purgeExpiredPrayer(now = new Date()): Promise<number> {
  if (getEnv().USE_MOCK_DATA) {
    const keep = mock.filter((p) => p.purgeAfter > now.getTime())
    const removed = mock.length - keep.length
    mock.length = 0
    mock.push(...keep)
    return removed
  }
  const r = await getPool().query(
    'DELETE FROM prayer_requests WHERE purge_after <= $1 RETURNING id',
    [now.toISOString()],
  )
  return r.rows.length
}

/** Simpan (atau hapus dengan `null`) teks pokok doa warta. Hanya untuk permohonan yang memberi izin warta. */
export async function setBulletinText(
  branchId: string,
  id: string,
  text: string | null,
): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    const p = mock.find((x) => x.id === id && x.branchId === branchId && x.shareInBulletin)
    if (!p) return false
    p.bulletinText = text
    return true
  }
  const r = await getPool().query(
    `UPDATE prayer_requests SET bulletin_text = $3
      WHERE id = $1 AND branch_id = $2 AND share_in_bulletin RETURNING id`,
    [id, branchId, text],
  )
  return r.rows.length > 0
}

/** Pokok doa untuk warta publik: hanya teks pengurus (bukan isi permohonan), yang berizin dan belum ditutup. */
export async function listBulletinPrayers(branchId: string, limit = 8): Promise<string[]> {
  if (getEnv().USE_MOCK_DATA) {
    return mock
      .filter(
        (p) =>
          p.branchId === branchId && p.shareInBulletin && p.bulletinText && p.status !== 'ditutup',
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .slice(0, limit)
      .map((p) => p.bulletinText as string)
  }
  const r = await getPool().query(
    `SELECT bulletin_text FROM prayer_requests
      WHERE branch_id = $1 AND share_in_bulletin AND bulletin_text IS NOT NULL AND status <> 'ditutup'
      ORDER BY created_at, id LIMIT $2`,
    [branchId, limit],
  )
  return r.rows.map((x) => String(x.bulletin_text))
}
