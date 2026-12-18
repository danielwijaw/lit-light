import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { getRetention } from '@/lib/data/retention'
import {
  GUEST_THROTTLE_PER_MINUTE,
  type GuestInput,
  type GuestStatus,
  INTERESTS,
  type Interest,
} from '@/lib/guests/schema'

export type GuestRow = {
  id: string
  nickname: string
  wa: string
  companions: string
  interests: Interest[]
  status: GuestStatus
  createdAt: string
  contactedAt: string | null
}

// Mode mock: di memori. Data pribadi tamu tidak pernah di-log.
type MockGuest = GuestRow & { branchId: string; purgeAfter: number }
const mock: MockGuest[] = []

/** Hanya untuk tes. */
export function resetMockGuests() {
  mock.length = 0
}

const addMonths = (from: Date, months: number) => {
  const d = new Date(from)
  d.setUTCMonth(d.getUTCMonth() + months)
  return d
}

const isInterest = (v: unknown): v is Interest => INTERESTS.includes(v as Interest)

/** Simpan kartu tamu. `throttled` bila cabang itu menerima terlalu banyak kartu dalam semenit. */
export async function createGuest(
  branchId: string,
  input: GuestInput,
  now = new Date(),
): Promise<'ok' | 'throttled'> {
  const purgeAfter = addMonths(now, (await getRetention(branchId)).guestMonths)

  if (getEnv().USE_MOCK_DATA) {
    const recent = mock.filter(
      (g) => g.branchId === branchId && now.getTime() - Date.parse(g.createdAt) < 60_000,
    )
    if (recent.length >= GUEST_THROTTLE_PER_MINUTE) return 'throttled'
    mock.push({
      id: randomUUID(),
      branchId,
      nickname: input.nickname,
      wa: input.wa,
      companions: input.companions,
      interests: input.interests,
      status: 'baru',
      createdAt: now.toISOString(),
      contactedAt: null,
      purgeAfter: purgeAfter.getTime(),
    })
    return 'ok'
  }

  const pool = getPool()
  const recent = await pool.query(
    `SELECT count(*)::int AS n FROM guests WHERE branch_id = $1 AND created_at > $2::timestamptz - interval '1 minute'`,
    [branchId, now.toISOString()],
  )
  if (Number(recent.rows[0].n) >= GUEST_THROTTLE_PER_MINUTE) return 'throttled'

  await pool.query(
    `INSERT INTO guests (branch_id, nickname, wa, companions, interests, consent_at, created_at, purge_after)
     VALUES ($1, $2, NULLIF($3, ''), $4, $5::text[], $6, $6, $7)`,
    [
      branchId,
      input.nickname,
      input.wa,
      input.companions,
      input.interests,
      now.toISOString(),
      purgeAfter.toISOString(),
    ],
  )
  return 'ok'
}

/** Antrean tindak lanjut: terlama dulu. Pemanggil wajib sudah memeriksa `guest.manage`. */
export async function listGuests(branchId: string): Promise<GuestRow[]> {
  if (getEnv().USE_MOCK_DATA) {
    return mock
      .filter((g) => g.branchId === branchId)
      .map((g) => ({
        id: g.id,
        nickname: g.nickname,
        wa: g.wa,
        companions: g.companions,
        interests: g.interests,
        status: g.status,
        createdAt: g.createdAt,
        contactedAt: g.contactedAt,
      }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }
  const r = await getPool().query(
    `SELECT id, nickname, wa, companions, interests, status, created_at, contacted_at
       FROM guests WHERE branch_id = $1 ORDER BY created_at, id`,
    [branchId],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    nickname: String(x.nickname),
    wa: x.wa ? String(x.wa) : '',
    companions: String(x.companions),
    interests: (x.interests as unknown[]).filter(isInterest),
    status: x.status as GuestStatus,
    createdAt: new Date(x.created_at as string | Date).toISOString(),
    contactedAt: x.contacted_at ? new Date(x.contacted_at as string | Date).toISOString() : null,
  }))
}

/** Ubah status; hanya untuk tamu di cabang itu. `false` bila tidak ditemukan. */
export async function setGuestStatus(
  branchId: string,
  id: string,
  status: GuestStatus,
  now = new Date(),
): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    const g = mock.find((x) => x.id === id && x.branchId === branchId)
    if (!g) return false
    g.status = status
    if (status === 'dihubungi' && !g.contactedAt) g.contactedAt = now.toISOString()
    return true
  }
  const r = await getPool().query(
    `UPDATE guests SET status = $3,
            contacted_at = CASE WHEN $3 = 'dihubungi' AND contacted_at IS NULL THEN $4::timestamptz ELSE contacted_at END
      WHERE id = $1 AND branch_id = $2 RETURNING id`,
    [id, branchId, status, now.toISOString()],
  )
  return r.rows.length > 0
}

/** Hapus kartu tamu yang lewat masa simpan. Dipanggil job terjadwal (menunggu keputusan hosting). */
export async function purgeExpiredGuests(now = new Date()): Promise<number> {
  if (getEnv().USE_MOCK_DATA) {
    const keep = mock.filter((g) => g.purgeAfter > now.getTime())
    const removed = mock.length - keep.length
    mock.length = 0
    mock.push(...keep)
    return removed
  }
  const r = await getPool().query('DELETE FROM guests WHERE purge_after <= $1 RETURNING id', [
    now.toISOString(),
  ])
  return r.rows.length
}
