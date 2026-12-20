import { createHash, randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { revokeAccess } from '@/lib/data/devices'
import { getEnv } from '@/lib/env'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import {
  type ArchiveInput,
  type ArchiveReason,
  type BranchStatus,
  type MemberInput,
  PAGE_SIZE,
} from '@/lib/members/schema'

export type MemberRow = {
  id: string
  fullName: string
  nickname: string
  sex: 'L' | 'P' | null
  birthDay: number | null
  birthMonth: number | null
  birthYear: number | null
  wa: string
  lifeStatus: 'hidup' | 'meninggal'
  baptizedOn: string | null
  sidiOn: string | null
  marriedOn: string | null
  branchStatus: BranchStatus
  household: { id: string; name: string; address: string } | null
  anonymizedAt: string | null
  /** Diarsipkan dari cabang ini (pindah/keluar/meninggal/lainnya); null = aktif. */
  archive: { on: string; reason: ArchiveReason } | null
}
export type MemberListItem = Pick<
  MemberRow,
  'id' | 'fullName' | 'nickname' | 'lifeStatus' | 'branchStatus'
> & {
  householdName: string
}
export type HouseholdOption = { id: string; name: string }
export type SaveResult = { ok: true; id: string } | { ok: false; reason: 'household' | 'not_found' }

// Mode mock: di memori, data fiktif. Data pribadi jemaat tidak pernah di-log.
type MockMember = MemberRow & { branchId: string }
type MockHousehold = { id: string; name: string; address: string; branchId: string }
const members: MockMember[] = []
const households: MockHousehold[] = []
const seeded = new Set<string>()

/** Hanya untuk tes. */
export function resetMockMembers() {
  members.length = 0
  households.length = 0
  seeded.clear()
}

const blank = {
  nickname: '',
  sex: null,
  birthDay: null,
  birthMonth: null,
  birthYear: null,
  wa: '',
  lifeStatus: 'hidup',
  baptizedOn: null,
  sidiOn: null,
  marriedOn: null,
  branchStatus: 'tetap',
  anonymizedAt: null,
  archive: null,
} as const

/** Id contoh yang stabil (dari cabang + nama) supaya rute dan halaman yang memuat modul ini terpisah tetap sepakat di mode mock. */
const stableId = (...parts: string[]) => {
  const h = createHash('sha1').update(parts.join('|')).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}

function seedMock(branchId: string) {
  if (seeded.has(branchId)) return
  seeded.add(branchId)
  const hh = (name: string, address: string) => {
    const h = { id: stableId(branchId, 'rt', name), name, address, branchId }
    households.push(h)
    return { id: h.id, name, address }
  }
  const a = hh('Keluarga Contoh Satu', 'Jl. Fiktif No. 1')
  const b = hh('Keluarga Contoh Dua', 'Jl. Fiktif No. 2')
  const add = (
    fullName: string,
    household: MemberRow['household'],
    extra: Partial<MemberRow> = {},
  ) =>
    members.push({
      ...blank,
      id: stableId(branchId, 'm', fullName),
      fullName,
      household,
      branchId,
      ...extra,
    })
  add('Andi Contoh', a, {
    sex: 'L',
    birthDay: 3,
    birthMonth: 5,
    birthYear: 1978,
    baptizedOn: '1998-04-12',
  })
  add('Siti Contoh', a, {
    nickname: 'Siti',
    sex: 'P',
    birthMonth: 9,
    birthYear: 1980,
    wa: '628120000001',
  })
  add('Dewi Contoh', a, { sex: 'P', birthDay: 20, birthMonth: 2, birthYear: 2015 })
  add('Bapak Fiktif', b, { sex: 'L', birthYear: 1950, lifeStatus: 'meninggal' })
  add('Cahya Tanpa Rumah', null, { branchStatus: 'simpatisan' })
}

const byName = (a: { fullName: string; id: string }, b: { fullName: string; id: string }) =>
  a.fullName.toLowerCase().localeCompare(b.fullName.toLowerCase()) || a.id.localeCompare(b.id)

const item = (m: MemberRow): MemberListItem => ({
  id: m.id,
  fullName: m.fullName,
  nickname: m.nickname,
  lifeStatus: m.lifeStatus,
  branchStatus: m.branchStatus,
  householdName: m.household?.name ?? '',
})

const SELECT = `
  SELECT m.id, m.full_name, m.nickname, m.sex, m.birth_day, m.birth_month, m.birth_year, m.wa, m.life_status,
         to_char(m.baptized_on, 'YYYY-MM-DD') AS baptized_on, to_char(m.sidi_on, 'YYYY-MM-DD') AS sidi_on,
         to_char(m.married_on, 'YYYY-MM-DD') AS married_on, mb.status AS branch_status, m.anonymized_at,
         to_char(mb.left_on, 'YYYY-MM-DD') AS left_on, mb.left_reason,
         h.id AS hid, h.name AS hname, h.address AS haddress
    FROM members m
    JOIN member_branches mb ON mb.member_id = m.id AND mb.branch_id = $1
    LEFT JOIN households h ON h.id = m.household_id`

// Tanpa filter cabang: satu baris per orang (DISTINCT ON), dipilih pemanggil lewat ORDER BY.
const SELECT_ANY = SELECT.replace('SELECT m.id', 'SELECT DISTINCT ON (m.id) m.id').replace(
  ' AND mb.branch_id = $1',
  '',
)

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))
const toRow = (x: Record<string, unknown>): MemberRow => ({
  id: String(x.id),
  fullName: String(x.full_name),
  nickname: String(x.nickname),
  sex: (x.sex as 'L' | 'P' | null) ?? null,
  birthDay: num(x.birth_day),
  birthMonth: num(x.birth_month),
  birthYear: num(x.birth_year),
  wa: x.wa ? String(x.wa) : '',
  lifeStatus: x.life_status as MemberRow['lifeStatus'],
  baptizedOn: x.baptized_on ? String(x.baptized_on) : null,
  sidiOn: x.sidi_on ? String(x.sidi_on) : null,
  marriedOn: x.married_on ? String(x.married_on) : null,
  branchStatus: x.branch_status as BranchStatus,
  anonymizedAt: x.anonymized_at ? new Date(x.anonymized_at as string | Date).toISOString() : null,
  archive: x.left_on ? { on: String(x.left_on), reason: x.left_reason as ArchiveReason } : null,
  household: x.hid
    ? { id: String(x.hid), name: String(x.hname), address: String(x.haddress) }
    : null,
})

/** Daftar per cabang, urut nama; paginasi keyset (kursor = id jemaat terakhir, bukan data pribadi). */
export async function listMembers(
  branchId: string,
  after?: string,
): Promise<{ items: MemberListItem[]; next: string | null }> {
  if (getEnv().USE_MOCK_DATA) {
    seedMock(branchId)
    const all = members.filter((m) => m.branchId === branchId && !m.archive).sort(byName)
    const start = after ? all.findIndex((m) => m.id === after) + 1 : 0
    const page = all.slice(start, start + PAGE_SIZE)
    return {
      items: page.map(item),
      next: start + PAGE_SIZE < all.length ? page[page.length - 1].id : null,
    }
  }
  const r = await getPool().query(
    `${SELECT}
      WHERE mb.left_on IS NULL AND ($2::uuid IS NULL OR (lower(m.full_name), m.id) > (SELECT lower(full_name), id FROM members WHERE id = $2))
      ORDER BY lower(m.full_name), m.id LIMIT ${PAGE_SIZE + 1}`,
    [branchId, after ?? null],
  )
  const rows = r.rows.map(toRow)
  const page = rows.slice(0, PAGE_SIZE)
  return { items: page.map(item), next: rows.length > PAGE_SIZE ? page[page.length - 1].id : null }
}

/** Satu halaman daftar jemaat bernomor (urut nama) beserta jumlah seluruhnya, untuk tabel admin. */
export async function pageMembers(
  branchId: string,
  page: number,
  perPage: number,
): Promise<{ items: MemberListItem[]; count: number }> {
  const offset = (Math.max(1, page) - 1) * perPage
  if (getEnv().USE_MOCK_DATA) {
    seedMock(branchId)
    const all = members.filter((m) => m.branchId === branchId && !m.archive).sort(byName)
    return { items: all.slice(offset, offset + perPage).map(item), count: all.length }
  }
  const pool = getPool()
  const [rows, total] = await Promise.all([
    pool.query(
      `${SELECT} WHERE mb.left_on IS NULL ORDER BY lower(m.full_name), m.id LIMIT ${perPage} OFFSET ${offset}`,
      [branchId],
    ),
    pool.query(
      'SELECT count(*)::int AS n FROM member_branches WHERE branch_id = $1 AND left_on IS NULL',
      [branchId],
    ),
  ])
  return { items: rows.rows.map(toRow).map(item), count: Number(total.rows[0]?.n ?? 0) }
}

const escapeLike = (q: string) => q.replace(/[\\%_]/g, (c) => `\\${c}`)

/** Cari nama/panggilan (maks. 50 hasil). Kata pencarian tidak pernah masuk URL (dikirim lewat Server Action). */
export async function searchMembers(branchId: string, q: string): Promise<MemberListItem[]> {
  const term = q.trim().toLowerCase()
  if (!term) return []
  if (getEnv().USE_MOCK_DATA) {
    seedMock(branchId)
    return members
      .filter(
        (m) =>
          m.branchId === branchId &&
          !m.archive &&
          `${m.fullName} ${m.nickname}`.toLowerCase().includes(term),
      )
      .sort(byName)
      .slice(0, PAGE_SIZE)
      .map(item)
  }
  const r = await getPool().query(
    `${SELECT}
      WHERE mb.left_on IS NULL AND (lower(m.full_name) LIKE $2 OR lower(m.nickname) LIKE $2)
      ORDER BY lower(m.full_name), m.id LIMIT ${PAGE_SIZE}`,
    [branchId, `%${escapeLike(term)}%`],
  )
  return r.rows.map((x) => item(toRow(x)))
}

export async function getMember(branchId: string, id: string): Promise<MemberRow | null> {
  if (getEnv().USE_MOCK_DATA) {
    seedMock(branchId)
    const m = members.find((x) => x.id === id && x.branchId === branchId)
    return m ? { ...m } : null
  }
  const r = await getPool().query(`${SELECT} WHERE m.id = $2`, [branchId, id])
  return r.rows[0] ? toRow(r.rows[0]) : null
}

/** Rumah tangga yang sudah punya anggota di cabang ini (untuk dipilih di formulir). */
export async function listHouseholds(branchId: string): Promise<HouseholdOption[]> {
  if (getEnv().USE_MOCK_DATA) {
    seedMock(branchId)
    return households
      .filter((h) => h.branchId === branchId)
      .map((h) => ({ id: h.id, name: h.name }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }
  const r = await getPool().query(
    `SELECT DISTINCT h.id, h.name FROM households h
       JOIN members m ON m.household_id = h.id
       JOIN member_branches mb ON mb.member_id = m.id AND mb.branch_id = $1 AND mb.left_on IS NULL
      ORDER BY h.name, h.id`,
    [branchId],
  )
  return r.rows.map((x) => ({ id: String(x.id), name: String(x.name) }))
}

async function householdInBranch(branchId: string, id: string): Promise<boolean> {
  const r = await getPool().query(
    `SELECT 1 FROM members m JOIN member_branches mb ON mb.member_id = m.id AND mb.branch_id = $1
      WHERE m.household_id = $2 LIMIT 1`,
    [branchId, id],
  )
  return r.rows.length > 0
}

function mockHousehold(
  branchId: string,
  h: MemberInput['household'],
): MemberRow['household'] | 'bad' {
  if (h.mode === 'none') return null
  if (h.mode === 'new') {
    const created = { id: randomUUID(), name: h.name, address: h.address, branchId }
    households.push(created)
    return { id: created.id, name: h.name, address: h.address }
  }
  const found = households.find((x) => x.id === h.id && x.branchId === branchId)
  return found ? { id: found.id, name: found.name, address: found.address } : 'bad'
}

const fields = (i: MemberInput) => [
  i.fullName,
  i.nickname,
  i.sex,
  i.birthDay,
  i.birthMonth,
  i.birthYear,
  i.wa,
  i.lifeStatus,
  i.baptizedOn,
  i.sidiOn,
  i.marriedOn,
]

/** Tambah jemaat ke cabang. Pemanggil wajib sudah memeriksa `member.write`. */
export async function createMember(branchId: string, input: MemberInput): Promise<SaveResult> {
  if (getEnv().USE_MOCK_DATA) {
    seedMock(branchId)
    const household = mockHousehold(branchId, input.household)
    if (household === 'bad') return { ok: false, reason: 'household' }
    const row: MockMember = {
      id: randomUUID(),
      branchId,
      household,
      fullName: input.fullName,
      nickname: input.nickname,
      sex: input.sex,
      birthDay: input.birthDay,
      birthMonth: input.birthMonth,
      birthYear: input.birthYear,
      wa: input.wa ?? '',
      lifeStatus: input.lifeStatus,
      baptizedOn: input.baptizedOn,
      sidiOn: input.sidiOn,
      marriedOn: input.marriedOn,
      branchStatus: input.branchStatus,
      anonymizedAt: null,
      archive: null,
    }
    members.push(row)
    return { ok: true, id: row.id }
  }
  const h = input.household
  if (h.mode === 'existing' && !(await householdInBranch(branchId, h.id)))
    return { ok: false, reason: 'household' }
  // Satu pernyataan (CTE) supaya rumah tangga baru, jemaat, dan keanggotaan cabang tersimpan atomik.
  const r = await getPool().query(
    `WITH hh AS (
       INSERT INTO households (name, address) SELECT $15, $16 WHERE $14 = 'new' RETURNING id
     ), m AS (
       INSERT INTO members (full_name, nickname, sex, birth_day, birth_month, birth_year, wa, life_status,
                            baptized_on, sidi_on, married_on, household_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, COALESCE((SELECT id FROM hh), $17::uuid)) RETURNING id
     ), mb AS (
       INSERT INTO member_branches (member_id, branch_id, status, is_primary, joined_on)
       SELECT id, $12, $13, true, current_date FROM m
     )
     SELECT id FROM m`,
    [
      ...fields(input),
      branchId,
      input.branchStatus,
      h.mode,
      h.mode === 'new' ? h.name : null,
      h.mode === 'new' ? h.address : null,
      h.mode === 'existing' ? h.id : null,
    ],
  )
  return { ok: true, id: String(r.rows[0].id) }
}

/** Ubah jemaat di cabang itu. */
export async function updateMember(
  branchId: string,
  id: string,
  input: MemberInput,
): Promise<SaveResult> {
  if (getEnv().USE_MOCK_DATA) {
    seedMock(branchId)
    const m = members.find((x) => x.id === id && x.branchId === branchId)
    if (!m || m.anonymizedAt || m.archive) return { ok: false, reason: 'not_found' }
    const household = mockHousehold(branchId, input.household)
    if (household === 'bad') return { ok: false, reason: 'household' }
    const person = {
      fullName: input.fullName,
      nickname: input.nickname,
      sex: input.sex,
      birthDay: input.birthDay,
      birthMonth: input.birthMonth,
      birthYear: input.birthYear,
      wa: input.wa ?? '',
      lifeStatus: input.lifeStatus,
      baptizedOn: input.baptizedOn,
      sidiOn: input.sidiOn,
      marriedOn: input.marriedOn,
    }
    // Satu orang, satu data: baris di cabang lain (mode mock menyimpan satu baris per cabang) ikut berubah.
    for (const x of members.filter((r) => r.id === id)) Object.assign(x, person)
    Object.assign(m, {
      branchStatus: input.branchStatus,
      // `none` pada pengubahan = "tidak diubah"? Tidak: formulir selalu mengirim pilihan lengkap, jadi `none` melepas.
      household,
    })
    return { ok: true, id }
  }
  const h = input.household
  if (h.mode === 'existing' && !(await householdInBranch(branchId, h.id))) {
    // Tetap boleh bila itu rumah tangga jemaat ini sendiri (tidak berubah).
    const own = await getMember(branchId, id)
    if (own?.household?.id !== h.id) return { ok: false, reason: 'household' }
  }
  const r = await getPool().query(
    `WITH target AS (
       SELECT m.id FROM members m JOIN member_branches mb ON mb.member_id = m.id AND mb.branch_id = $12
        WHERE m.id = $18 AND m.anonymized_at IS NULL AND mb.left_on IS NULL
     ), hh AS (
       INSERT INTO households (name, address) SELECT $15, $16 WHERE $14 = 'new' AND EXISTS (SELECT 1 FROM target) RETURNING id
     ), m AS (
       UPDATE members SET full_name = $1, nickname = $2, sex = $3, birth_day = $4, birth_month = $5, birth_year = $6,
              wa = $7, life_status = $8, baptized_on = $9, sidi_on = $10, married_on = $11,
              household_id = COALESCE((SELECT id FROM hh), $17::uuid), updated_at = now()
        WHERE id IN (SELECT id FROM target) RETURNING id
     ), mb AS (
       UPDATE member_branches SET status = $13 WHERE member_id IN (SELECT id FROM m) AND branch_id = $12
     )
     SELECT id FROM m`,
    [
      ...fields(input),
      branchId,
      input.branchStatus,
      h.mode,
      h.mode === 'new' ? h.name : null,
      h.mode === 'new' ? h.address : null,
      h.mode === 'existing' ? h.id : null,
      id,
    ],
  )
  return r.rows[0] ? { ok: true, id } : { ok: false, reason: 'not_found' }
}

export type MilestoneField = 'baptizedOn' | 'sidiOn' | 'marriedOn'
const MILESTONE_COLUMN = {
  baptizedOn: 'baptized_on',
  sidiOn: 'sidi_on',
  marriedOn: 'married_on',
} as const

/** Isi satu tanggal tonggak (baptis/sidi/nikah) hanya bila masih kosong; tidak menimpa catatan yang sudah ada. */
export async function setMemberMilestone(
  branchId: string,
  id: string,
  field: MilestoneField,
  date: string,
): Promise<'ok' | 'not_found' | 'already'> {
  if (getEnv().USE_MOCK_DATA) {
    seedMock(branchId)
    const m = members.find((x) => x.id === id && x.branchId === branchId)
    if (!m || m.anonymizedAt || m.archive) return 'not_found'
    if (m[field]) return 'already'
    for (const x of members.filter((r) => r.id === id)) x[field] = date
    return 'ok'
  }
  const col = MILESTONE_COLUMN[field]
  const pg = getPool()
  const r = await pg.query(
    `UPDATE members SET ${col} = $3::date, updated_at = now()
      WHERE id = $2 AND ${col} IS NULL AND anonymized_at IS NULL
        AND EXISTS (SELECT 1 FROM member_branches mb WHERE mb.member_id = members.id AND mb.branch_id = $1 AND mb.left_on IS NULL)
      RETURNING id`,
    [branchId, id, date],
  )
  if (r.rows.length > 0) return 'ok'
  const m = await getMember(branchId, id)
  return m && !m.archive && !m.anonymizedAt ? 'already' : 'not_found'
}

/** Jemaat cabang (maks. 5000), aktif saja atau termasuk arsip (`all`: duplikat impor, laporan). Pemanggil wajib memeriksa izinnya. */
export const ALL_LIMIT = 5000
export async function listAllMembers(
  branchId: string,
  scope: 'active' | 'all' = 'active',
): Promise<MemberRow[]> {
  if (getEnv().USE_MOCK_DATA) {
    seedMock(branchId)
    return members
      .filter((m) => m.branchId === branchId && (scope === 'all' || !m.archive))
      .sort(byName)
      .slice(0, ALL_LIMIT)
      .map((m) => ({ ...m }))
  }
  const r = await getPool().query(
    `${SELECT} ${scope === 'all' ? '' : 'WHERE mb.left_on IS NULL'} ORDER BY lower(m.full_name), m.id LIMIT ${ALL_LIMIT}`,
    [branchId],
  )
  return r.rows.map(toRow)
}

export type EraseResult = 'ok' | 'not_found' | 'already'
export const ANON_NAME = 'Anggota anonim'

const dropEmptyMockHousehold = (householdId: string | undefined) => {
  if (householdId && !members.some((m) => m.household?.id === householdId)) {
    const i = households.findIndex((h) => h.id === householdId)
    if (i >= 0) households.splice(i, 1)
  }
}

/**
 * Anonimkan: nama, panggilan, WhatsApp, tanggal & bulan lahir, tanggal baptis/sidi/nikah, dan rumah tangga
 * (beserta alamat bila tak ada anggota lain) dihapus. Tahun lahir, jenis kelamin, dan status tetap agar statistik
 * tidak berubah. Tidak bisa dibatalkan. Pemanggil wajib sudah memeriksa `member.erase`.
 */
export async function anonymizeMember(
  branchId: string,
  id: string,
  now = new Date(),
): Promise<EraseResult> {
  const found = await getMember(branchId, id)
  if (!found) return 'not_found'
  if (found.anonymizedAt) return 'already'

  if (getEnv().USE_MOCK_DATA) {
    const oldHousehold = members.find((x) => x.id === id)!.household?.id
    // Data pribadi satu orang dihapus di semua cabang tempat ia terdaftar.
    for (const m of members.filter((x) => x.id === id))
      Object.assign(m, {
        fullName: ANON_NAME,
        nickname: '',
        wa: '',
        birthDay: null,
        birthMonth: null,
        baptizedOn: null,
        sidiOn: null,
        marriedOn: null,
        household: null,
        anonymizedAt: now.toISOString(),
      })
    dropEmptyMockHousehold(oldHousehold)
    await revokeAccess(id, null)
    return 'ok'
  }
  const r = await getPool().query(
    `WITH old AS (SELECT household_id FROM members WHERE id = $1 AND anonymized_at IS NULL),
          m AS (
            UPDATE members SET full_name = $3, nickname = '', wa = NULL, birth_day = NULL, birth_month = NULL,
                   baptized_on = NULL, sidi_on = NULL, married_on = NULL, household_id = NULL,
                   anonymized_at = $2, updated_at = now()
             WHERE id = $1 AND anonymized_at IS NULL RETURNING id
          ),
          rel AS (UPDATE relationships SET married_on = NULL WHERE person_a = $1 OR person_b = $1),
          hh AS (
            DELETE FROM households WHERE id IN (SELECT household_id FROM old)
               AND NOT EXISTS (SELECT 1 FROM members x WHERE x.household_id = households.id AND x.id <> $1)
          )
     SELECT id FROM m`,
    [id, now.toISOString(), ANON_NAME],
  )
  if (r.rows.length) await revokeAccess(id, null)
  return r.rows.length ? 'ok' : 'already'
}

/** Hapus permanen satu jemaat beserta hubungan keluarga dan persetujuannya (cascade). Tidak bisa dibatalkan. */
export async function deleteMember(branchId: string, id: string): Promise<EraseResult> {
  const found = await getMember(branchId, id)
  if (!found) return 'not_found'

  if (getEnv().USE_MOCK_DATA) {
    const oldHousehold = members.find((x) => x.id === id)!.household?.id
    for (let i = members.length - 1; i >= 0; i--) if (members[i].id === id) members.splice(i, 1)
    dropEmptyMockHousehold(oldHousehold)
    return 'ok'
  }
  const r = await getPool().query(
    `WITH old AS (SELECT household_id FROM members WHERE id = $1),
          del AS (DELETE FROM members WHERE id = $1 RETURNING id),
          hh AS (
            DELETE FROM households WHERE id IN (SELECT household_id FROM old)
               AND NOT EXISTS (SELECT 1 FROM members x WHERE x.household_id = households.id AND x.id <> $1)
          )
     SELECT id FROM del`,
    [id],
  )
  return r.rows.length ? 'ok' : 'not_found'
}

export type ArchiveResult = 'ok' | 'not_found' | 'already' | 'not_archived'

/**
 * Arsipkan dari cabang ini: tanggal + alasan dicatat, jemaat keluar dari daftar aktif dan laporan tetapi datanya
 * tetap (bisa dipulihkan). Alasan "meninggal" sekaligus menandai status hidup = meninggal.
 */
export async function archiveMember(
  branchId: string,
  id: string,
  input: ArchiveInput,
): Promise<ArchiveResult> {
  const found = await getMember(branchId, id)
  if (!found) return 'not_found'
  if (found.archive) return 'already'
  if (getEnv().USE_MOCK_DATA) {
    const m = members.find((x) => x.id === id && x.branchId === branchId)!
    m.archive = { on: input.on, reason: input.reason }
    if (input.reason === 'meninggal') m.lifeStatus = 'meninggal'
    await revokeAccess(id, branchId)
    return 'ok'
  }
  const r = await getPool().query(
    `WITH t AS (
       UPDATE member_branches SET left_on = $3, left_reason = $4
        WHERE member_id = $1 AND branch_id = $2 AND left_on IS NULL RETURNING member_id
     ), d AS (
       UPDATE members SET life_status = 'meninggal', updated_at = now()
        WHERE id IN (SELECT member_id FROM t) AND $4 = 'meninggal'
     )
     SELECT member_id FROM t`,
    [id, branchId, input.on, input.reason],
  )
  if (r.rows.length) await revokeAccess(id, branchId)
  return r.rows.length ? 'ok' : 'already'
}

/** Pulihkan dari arsip. Status hidup/meninggal tidak diubah kembali (ubah lewat formulir bila keliru). */
export async function restoreMember(branchId: string, id: string): Promise<ArchiveResult> {
  const found = await getMember(branchId, id)
  if (!found) return 'not_found'
  if (!found.archive) return 'not_archived'
  if (getEnv().USE_MOCK_DATA) {
    members.find((x) => x.id === id && x.branchId === branchId)!.archive = null
    return 'ok'
  }
  const r = await getPool().query(
    `UPDATE member_branches SET left_on = NULL, left_reason = NULL
      WHERE member_id = $1 AND branch_id = $2 AND left_on IS NOT NULL RETURNING member_id`,
    [id, branchId],
  )
  return r.rows.length ? 'ok' : 'not_archived'
}

export type ArchivedItem = { id: string; fullName: string; on: string; reason: ArchiveReason }

/** Jemaat yang diarsipkan dari cabang ini, terbaru dulu (maks. 500). */
export async function listArchived(branchId: string): Promise<ArchivedItem[]> {
  const toItem = (m: MemberRow): ArchivedItem => ({
    id: m.id,
    fullName: m.fullName,
    on: m.archive!.on,
    reason: m.archive!.reason,
  })
  if (getEnv().USE_MOCK_DATA) {
    seedMock(branchId)
    return members
      .filter((m) => m.branchId === branchId && m.archive)
      .map(toItem)
      .sort((a, b) => b.on.localeCompare(a.on) || a.fullName.localeCompare(b.fullName))
      .slice(0, 500)
  }
  const r = await getPool().query(
    `${SELECT} WHERE mb.left_on IS NOT NULL ORDER BY mb.left_on DESC, lower(m.full_name), m.id LIMIT 500`,
    [branchId],
  )
  return r.rows.map((x) => toItem(toRow(x)))
}

// ── Lintas cabang ────────────────────────────────────────────────────────────

export type BranchMembership = { branchId: string; status: BranchStatus; archived: boolean }
export type CrossResult = 'ok' | 'not_found' | 'already' | 'exists'

/** Keanggotaan satu orang di semua cabang (id cabang + status). Pemanggil wajib membatasi siapa yang boleh melihatnya. */
export async function memberBranches(id: string): Promise<BranchMembership[]> {
  if (getEnv().USE_MOCK_DATA) {
    return members
      .filter((m) => m.id === id)
      .map((m) => ({ branchId: m.branchId, status: m.branchStatus, archived: Boolean(m.archive) }))
  }
  const r = await getPool().query(
    `SELECT mb.branch_id, mb.status, mb.left_on FROM member_branches mb
       JOIN branches b ON b.id = mb.branch_id WHERE mb.member_id = $1 ORDER BY b.created_at, b.id`,
    [id],
  )
  return r.rows.map((x) => ({
    branchId: String(x.branch_id),
    status: x.status as BranchStatus,
    archived: Boolean(x.left_on),
  }))
}

/**
 * Daftarkan juga di cabang lain (tetap aktif di cabang asal). Bila di sana pernah diarsipkan, diaktifkan kembali.
 * Pemanggil wajib sudah memeriksa `member.write` di KEDUA cabang dan bahwa cabang tujuan nyata.
 */
export async function joinBranch(
  fromBranch: string,
  id: string,
  toBranch: string,
  status: BranchStatus,
): Promise<CrossResult> {
  const found = await getMember(fromBranch, id)
  if (!found) return 'not_found'
  if (getEnv().USE_MOCK_DATA) {
    const there = members.find((m) => m.id === id && m.branchId === toBranch)
    if (there && !there.archive) return 'exists'
    if (there) Object.assign(there, { archive: null, branchStatus: status })
    else members.push({ ...found, branchId: toBranch, branchStatus: status, archive: null })
    return 'ok'
  }
  const r = await getPool().query(
    `INSERT INTO member_branches (member_id, branch_id, status, is_primary, joined_on)
     SELECT $1, $3, $4, false, current_date
      WHERE EXISTS (SELECT 1 FROM member_branches WHERE member_id = $1 AND branch_id = $2)
     ON CONFLICT (member_id, branch_id) DO UPDATE
        SET status = $4, left_on = NULL, left_reason = NULL, joined_on = current_date
      WHERE member_branches.left_on IS NOT NULL
     RETURNING member_id`,
    [id, fromBranch, toBranch, status],
  )
  return r.rows.length ? 'ok' : 'exists'
}

/**
 * Pindahkan ke cabang lain: diarsipkan di cabang asal (alasan "pindah") dan aktif di cabang tujuan sebagai
 * "pindahan"; cabang utama ikut berpindah. Satu pernyataan, jadi atomik. Izin seperti `joinBranch`.
 */
export async function transferMember(
  fromBranch: string,
  id: string,
  toBranch: string,
  on: string,
): Promise<CrossResult> {
  const found = await getMember(fromBranch, id)
  if (!found) return 'not_found'
  if (found.archive) return 'already'
  if (getEnv().USE_MOCK_DATA) {
    const there = members.find((m) => m.id === id && m.branchId === toBranch)
    if (there && !there.archive) return 'exists'
    const here = members.find((m) => m.id === id && m.branchId === fromBranch)!
    here.archive = { on, reason: 'pindah' }
    if (there) Object.assign(there, { archive: null, branchStatus: 'pindahan' })
    else members.push({ ...here, branchId: toBranch, branchStatus: 'pindahan', archive: null })
    return 'ok'
  }
  const r = await getPool().query(
    `WITH was AS (
       SELECT is_primary FROM member_branches WHERE member_id = $1 AND branch_id = $2 AND left_on IS NULL
     ), src AS (
       UPDATE member_branches SET left_on = $4, left_reason = 'pindah', is_primary = false
        WHERE member_id = $1 AND branch_id = $2 AND left_on IS NULL
          AND NOT EXISTS (SELECT 1 FROM member_branches t WHERE t.member_id = $1 AND t.branch_id = $3 AND t.left_on IS NULL)
        RETURNING member_id
     ), dst AS (
       INSERT INTO member_branches (member_id, branch_id, status, is_primary, joined_on)
       SELECT member_id, $3, 'pindahan', COALESCE((SELECT is_primary FROM was), false), $4 FROM src
       ON CONFLICT (member_id, branch_id) DO UPDATE
          SET status = 'pindahan', left_on = NULL, left_reason = NULL, is_primary = EXCLUDED.is_primary, joined_on = EXCLUDED.joined_on
       RETURNING member_id
     )
     SELECT member_id FROM dst`,
    [id, fromBranch, toBranch, on],
  )
  return r.rows.length ? 'ok' : 'exists'
}

/** Seluruh jemaat gereja, tiap orang sekali (laporan gabungan). Memilih keanggotaan yang masih aktif, lalu yang utama. */
export async function listCombinedMembers(): Promise<MemberRow[]> {
  if (getEnv().USE_MOCK_DATA) {
    for (const b of DEMO_BRANCHES) seedMock(b.id)
    const best = new Map<string, MockMember>()
    for (const m of members) {
      const cur = best.get(m.id)
      if (!cur || (cur.archive && !m.archive)) best.set(m.id, m)
    }
    return [...best.values()].slice(0, ALL_LIMIT).map((m) => ({ ...m }))
  }
  const r = await getPool().query(
    `${SELECT_ANY} ORDER BY m.id, (mb.left_on IS NULL) DESC, mb.is_primary DESC LIMIT ${ALL_LIMIT}`,
  )
  return r.rows.map(toRow)
}
