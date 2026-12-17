import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { type BranchStatus, type MemberInput, PAGE_SIZE } from '@/lib/members/schema'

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
} as const

function seedMock(branchId: string) {
  if (seeded.has(branchId)) return
  seeded.add(branchId)
  const hh = (name: string, address: string) => {
    const h = { id: randomUUID(), name, address, branchId }
    households.push(h)
    return { id: h.id, name, address }
  }
  const a = hh('Keluarga Contoh Satu', 'Jl. Fiktif No. 1')
  const b = hh('Keluarga Contoh Dua', 'Jl. Fiktif No. 2')
  const add = (
    fullName: string,
    household: MemberRow['household'],
    extra: Partial<MemberRow> = {},
  ) => members.push({ ...blank, id: randomUUID(), fullName, household, branchId, ...extra })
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
         to_char(m.married_on, 'YYYY-MM-DD') AS married_on, mb.status AS branch_status,
         h.id AS hid, h.name AS hname, h.address AS haddress
    FROM members m
    JOIN member_branches mb ON mb.member_id = m.id AND mb.branch_id = $1
    LEFT JOIN households h ON h.id = m.household_id`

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
    const all = members.filter((m) => m.branchId === branchId).sort(byName)
    const start = after ? all.findIndex((m) => m.id === after) + 1 : 0
    const page = all.slice(start, start + PAGE_SIZE)
    return {
      items: page.map(item),
      next: start + PAGE_SIZE < all.length ? page[page.length - 1].id : null,
    }
  }
  const r = await getPool().query(
    `${SELECT}
      WHERE ($2::uuid IS NULL OR (lower(m.full_name), m.id) > (SELECT lower(full_name), id FROM members WHERE id = $2))
      ORDER BY lower(m.full_name), m.id LIMIT ${PAGE_SIZE + 1}`,
    [branchId, after ?? null],
  )
  const rows = r.rows.map(toRow)
  const page = rows.slice(0, PAGE_SIZE)
  return { items: page.map(item), next: rows.length > PAGE_SIZE ? page[page.length - 1].id : null }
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
          m.branchId === branchId && `${m.fullName} ${m.nickname}`.toLowerCase().includes(term),
      )
      .sort(byName)
      .slice(0, PAGE_SIZE)
      .map(item)
  }
  const r = await getPool().query(
    `${SELECT}
      WHERE lower(m.full_name) LIKE $2 OR lower(m.nickname) LIKE $2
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
       JOIN member_branches mb ON mb.member_id = m.id AND mb.branch_id = $1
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
    if (!m) return { ok: false, reason: 'not_found' }
    const household = mockHousehold(branchId, input.household)
    if (household === 'bad') return { ok: false, reason: 'household' }
    Object.assign(m, {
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
       SELECT m.id FROM members m JOIN member_branches mb ON mb.member_id = m.id AND mb.branch_id = $12 WHERE m.id = $18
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

/** Seluruh jemaat cabang (maks. 5000) untuk ekspor dan deteksi duplikat impor. Pemanggil wajib memeriksa izinnya. */
export const ALL_LIMIT = 5000
export async function listAllMembers(branchId: string): Promise<MemberRow[]> {
  if (getEnv().USE_MOCK_DATA) {
    seedMock(branchId)
    return members
      .filter((m) => m.branchId === branchId)
      .sort(byName)
      .slice(0, ALL_LIMIT)
      .map((m) => ({ ...m }))
  }
  const r = await getPool().query(
    `${SELECT} ORDER BY lower(m.full_name), m.id LIMIT ${ALL_LIMIT}`,
    [branchId],
  )
  return r.rows.map(toRow)
}
