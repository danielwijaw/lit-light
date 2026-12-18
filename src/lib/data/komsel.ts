import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { DEMO_BRANCHES, DEMO_KOMSEL } from '@/lib/mock/fixtures'
import type { Komsel, KomselInput } from '@/lib/komsel/schema'

// Mode mock: di memori, disemai dari fixture demo.
const mock: Komsel[] = []
let seeded = false

function ensureSeed() {
  if (seeded) return
  seeded = true
  for (const k of DEMO_KOMSEL)
    mock.push({ ...k, branchName: DEMO_BRANCHES.find((b) => b.id === k.branchId)?.name ?? '' })
}

/** Hanya untuk tes. */
export function resetMockKomsel() {
  mock.length = 0
  seeded = false
}

const isMock = () => getEnv().USE_MOCK_DATA
const SELECT = `SELECT k.id, k.branch_id, b.name AS branch_name, k.name, k.day_of_week,
       to_char(k.start_time, 'HH24:MI') AS start_time, k.area, k.description, k.leader_nickname, k.status
  FROM komsel k JOIN branches b ON b.id = k.branch_id`
const ORDER = 'ORDER BY k.day_of_week, k.start_time, k.name, k.id'

const toKomsel = (r: Record<string, unknown>): Komsel => ({
  id: String(r.id),
  branchId: String(r.branch_id),
  branchName: String(r.branch_name),
  name: String(r.name),
  dayOfWeek: Number(r.day_of_week),
  startTime: String(r.start_time),
  area: String(r.area),
  description: String(r.description),
  leaderNickname: String(r.leader_nickname),
  status: r.status === 'aktif' ? 'aktif' : 'disembunyikan',
})

const byTime = (a: Komsel, b: Komsel) =>
  a.dayOfWeek - b.dayOfWeek ||
  a.startTime.localeCompare(b.startTime) ||
  a.name.localeCompare(b.name)

/** Untuk pengurus: semua komsel satu cabang, termasuk yang disembunyikan. Pemanggil memeriksa izin. */
export async function listKomselForBranch(branchId: string): Promise<Komsel[]> {
  if (isMock()) {
    ensureSeed()
    return mock.filter((k) => k.branchId === branchId).sort(byTime)
  }
  const r = await getPool().query(`${SELECT} WHERE k.branch_id = $1 ${ORDER}`, [branchId])
  return r.rows.map(toKomsel)
}

/** Publik: hanya yang tampil, semua cabang. Saringan dilakukan pemanggil (`filterKomsel`). */
export async function listActiveKomsel(): Promise<Komsel[]> {
  if (isMock()) {
    ensureSeed()
    return mock.filter((k) => k.status === 'aktif').sort(byTime)
  }
  const r = await getPool().query(`${SELECT} WHERE k.status = 'aktif' ${ORDER}`)
  return r.rows.map(toKomsel)
}

export async function getKomsel(id: string): Promise<Komsel | null> {
  if (isMock()) {
    ensureSeed()
    const k = mock.find((x) => x.id === id)
    return k ? { ...k } : null
  }
  const r = await getPool().query(`${SELECT} WHERE k.id = $1`, [id])
  return r.rows[0] ? toKomsel(r.rows[0]) : null
}

/** Pemanggil wajib sudah memeriksa izin untuk `branchId`. */
export async function createKomsel(branchId: string, input: KomselInput): Promise<string> {
  if (isMock()) {
    ensureSeed()
    const id = crypto.randomUUID()
    const branchName = DEMO_BRANCHES.find((b) => b.id === branchId)?.name ?? ''
    mock.push({ ...input, id, branchId, branchName })
    return id
  }
  const r = await getPool().query(
    `INSERT INTO komsel (branch_id, name, day_of_week, start_time, area, description, leader_nickname, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [
      branchId,
      input.name,
      input.dayOfWeek,
      input.startTime,
      input.area,
      input.description,
      input.leaderNickname,
      input.status,
    ],
  )
  return String(r.rows[0].id)
}

export async function updateKomsel(id: string, input: KomselInput): Promise<boolean> {
  if (isMock()) {
    ensureSeed()
    const k = mock.find((x) => x.id === id)
    if (!k) return false
    Object.assign(k, input)
    return true
  }
  const r = await getPool().query(
    `UPDATE komsel SET name = $2, day_of_week = $3, start_time = $4, area = $5, description = $6,
            leader_nickname = $7, status = $8 WHERE id = $1 RETURNING id`,
    [
      id,
      input.name,
      input.dayOfWeek,
      input.startTime,
      input.area,
      input.description,
      input.leaderNickname,
      input.status,
    ],
  )
  return r.rows.length > 0
}

export async function deleteKomsel(id: string): Promise<boolean> {
  if (isMock()) {
    ensureSeed()
    const i = mock.findIndex((x) => x.id === id)
    if (i < 0) return false
    mock.splice(i, 1)
    return true
  }
  const r = await getPool().query('DELETE FROM komsel WHERE id = $1 RETURNING id', [id])
  return r.rows.length > 0
}
