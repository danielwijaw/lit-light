import { randomUUID } from 'node:crypto'
import { getMember, listMembers, searchMembers } from '@/lib/data/members'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import {
  type ConsentInput,
  type ConsentMethod,
  type ConsentPurpose,
  consentProblem,
  deriveFamily,
  type Edge,
  type RelationInput,
  toEdgeRow,
  wouldCycle,
} from '@/lib/members/family'

export type PersonRef = { personId: string; fullName: string }
export type KinView = PersonRef & { edgeId: string; subtype: string; marriedOn?: string | null }
export type FamilyView = {
  parents: KinView[]
  children: KinView[]
  spouses: KinView[]
  siblings: PersonRef[]
  grandparents: PersonRef[]
  grandchildren: PersonRef[]
}
export type ConsentView = {
  id: string
  purpose: ConsentPurpose
  method: ConsentMethod
  grantedByName: string | null
  grantedAt: string
  withdrawnAt: string | null
}
export type AddRelationResult = 'ok' | 'not_found' | 'cycle' | 'duplicate'
export type GrantResult =
  'ok' | 'not_found' | 'already' | 'wali_wajib' | 'bukan_wali' | 'dewasa_sendiri'

// Mode mock: di memori. Data pribadi tidak pernah di-log.
type MockConsent = ConsentView & { memberId: string; grantedBy: string | null }
const mockEdges: Edge[] = []
const mockConsents: MockConsent[] = []
const seeded = new Set<string>()

/** Hanya untuk tes. */
export function resetMockFamily() {
  mockEdges.length = 0
  mockConsents.length = 0
  seeded.clear()
}

async function seedMock(branchId: string) {
  if (seeded.has(branchId)) return
  seeded.add(branchId)
  const id = async (name: string) => (await searchMembers(branchId, name))[0]?.id
  const [andi, siti, dewi] = await Promise.all([
    id('Andi Contoh'),
    id('Siti Contoh'),
    id('Dewi Contoh'),
  ])
  if (!andi || !siti || !dewi) return
  const [a, b] = andi < siti ? [andi, siti] : [siti, andi]
  mockEdges.push(
    { id: randomUUID(), a, b, type: 'spouse_of', subtype: 'menikah', marriedOn: '2005-06-11' },
    { id: randomUUID(), a: andi, b: dewi, type: 'parent_of', subtype: 'kandung', marriedOn: null },
    { id: randomUUID(), a: siti, b: dewi, type: 'parent_of', subtype: 'kandung', marriedOn: null },
  )
}

const toEdge = (x: Record<string, unknown>): Edge => ({
  id: String(x.id),
  a: String(x.person_a),
  b: String(x.person_b),
  type: x.type as Edge['type'],
  subtype: String(x.subtype),
  marriedOn: x.married_on ? String(x.married_on) : null,
})
const EDGE_COLS = `id, person_a, person_b, type, subtype, to_char(married_on, 'YYYY-MM-DD') AS married_on`

async function edgesAround(ids: string[]): Promise<Edge[]> {
  if (ids.length === 0) return []
  if (getEnv().USE_MOCK_DATA) return mockEdges.filter((e) => ids.includes(e.a) || ids.includes(e.b))
  const r = await getPool().query(
    `SELECT ${EDGE_COLS} FROM relationships WHERE person_a = ANY($1::uuid[]) OR person_b = ANY($1::uuid[])`,
    [ids],
  )
  return r.rows.map(toEdge)
}

/** Nama jemaat yang ada di cabang ini; yang di luar cabang sengaja tidak muncul (batas data antar cabang). */
async function namesInBranch(branchId: string, ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (ids.length === 0) return out
  if (getEnv().USE_MOCK_DATA) {
    for (const id of ids) {
      const m = await getMember(branchId, id)
      if (m) out.set(id, m.fullName)
    }
    return out
  }
  const r = await getPool().query(
    `SELECT m.id, m.full_name FROM members m JOIN member_branches mb ON mb.member_id = m.id AND mb.branch_id = $1
      WHERE m.id = ANY($2::uuid[])`,
    [branchId, ids],
  )
  for (const x of r.rows) out.set(String(x.id), String(x.full_name))
  return out
}

/** Pilihan untuk menautkan keluarga: jemaat cabang ini (maks. 300, urut nama), tanpa orang itu sendiri. */
export async function listLinkOptions(branchId: string, exceptId: string): Promise<PersonRef[]> {
  if (getEnv().USE_MOCK_DATA) {
    const { items } = await listMembers(branchId)
    return items
      .filter((m) => m.id !== exceptId)
      .map((m) => ({ personId: m.id, fullName: m.fullName }))
  }
  const r = await getPool().query(
    `SELECT m.id, m.full_name FROM members m JOIN member_branches mb ON mb.member_id = m.id AND mb.branch_id = $1
      WHERE m.id <> $2 AND mb.left_on IS NULL ORDER BY lower(m.full_name), m.id LIMIT 300`,
    [branchId, exceptId],
  )
  return r.rows.map((x) => ({ personId: String(x.id), fullName: String(x.full_name) }))
}

async function loadEdges(me: string): Promise<Edge[]> {
  const near = await edgesAround([me])
  const ids = [...new Set(near.flatMap((e) => [e.a, e.b]))]
  const wide = await edgesAround(ids)
  return [...new Map([...near, ...wide].map((e) => [e.id, e])).values()]
}

/** Keluarga terdekat satu jemaat (hanya anggota cabang ini yang ditampilkan). */
export async function getFamily(branchId: string, memberId: string): Promise<FamilyView> {
  if (getEnv().USE_MOCK_DATA) await seedMock(branchId)
  const f = deriveFamily(memberId, await loadEdges(memberId))
  const all = [
    ...f.parents.map((k) => k.personId),
    ...f.children.map((k) => k.personId),
    ...f.spouses.map((k) => k.personId),
    ...f.siblings,
    ...f.grandparents,
    ...f.grandchildren,
  ]
  const names = await namesInBranch(branchId, [...new Set(all)])
  const kin = <T extends { personId: string }>(xs: T[]) =>
    xs.filter((x) => names.has(x.personId)).map((x) => ({ ...x, fullName: names.get(x.personId)! }))
  const refs = (ids: string[]): PersonRef[] => kin(ids.map((personId) => ({ personId })))
  return {
    parents: kin(f.parents),
    children: kin(f.children),
    spouses: kin(f.spouses),
    siblings: refs(f.siblings),
    grandparents: refs(f.grandparents),
    grandchildren: refs(f.grandchildren),
  }
}

/** Tautkan dua jemaat di cabang ini. Pemanggil wajib sudah memeriksa `member.write`. */
export async function addRelation(
  branchId: string,
  memberId: string,
  input: RelationInput,
): Promise<AddRelationResult> {
  if (input.other === memberId) return 'cycle'
  const [me, other] = await Promise.all([
    getMember(branchId, memberId),
    getMember(branchId, input.other),
  ])
  if (!me || !other) return 'not_found'
  const row = toEdgeRow(memberId, input)
  if (row.type === 'parent_of') {
    if (getEnv().USE_MOCK_DATA) await seedMock(branchId)
    // seluruh keturunan anak harus terbaca, jadi muat relasi sampai ke akar yang relevan
    const edges = await descendantsEdges(row.b)
    if (wouldCycle(row.a, row.b, edges)) return 'cycle'
  }
  if (getEnv().USE_MOCK_DATA) {
    if (mockEdges.some((e) => e.a === row.a && e.b === row.b && e.type === row.type))
      return 'duplicate'
    mockEdges.push({ id: randomUUID(), ...row })
    return 'ok'
  }
  const r = await getPool().query(
    `INSERT INTO relationships (person_a, person_b, type, subtype, married_on) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (person_a, person_b, type) DO NOTHING RETURNING id`,
    [row.a, row.b, row.type, row.subtype, row.marriedOn],
  )
  return r.rows.length ? 'ok' : 'duplicate'
}

/** Semua relasi `parent_of` di bawah `root` (lintas generasi), untuk deteksi lingkaran. */
async function descendantsEdges(root: string): Promise<Edge[]> {
  if (getEnv().USE_MOCK_DATA) return mockEdges
  const r = await getPool().query(
    `WITH RECURSIVE d(id) AS (
       SELECT $1::uuid
       UNION SELECT r.person_b FROM relationships r JOIN d ON r.person_a = d.id WHERE r.type = 'parent_of'
     ) SELECT ${EDGE_COLS} FROM relationships WHERE type = 'parent_of' AND person_a IN (SELECT id FROM d)`,
    [root],
  )
  return r.rows.map(toEdge)
}

/** Lepas satu hubungan milik jemaat ini (kedua ujungnya harus jemaat cabang ini). */
export async function removeRelation(
  branchId: string,
  memberId: string,
  edgeId: string,
): Promise<boolean> {
  if (!(await getMember(branchId, memberId))) return false
  if (getEnv().USE_MOCK_DATA) {
    const i = mockEdges.findIndex((e) => e.id === edgeId && (e.a === memberId || e.b === memberId))
    if (i < 0) return false
    mockEdges.splice(i, 1)
    return true
  }
  const r = await getPool().query(
    `DELETE FROM relationships WHERE id = $1 AND (person_a = $2 OR person_b = $2) RETURNING id`,
    [edgeId, memberId],
  )
  return r.rows.length > 0
}

/** Id orang tua/wali yang tertaut (dari seluruh relasi `parent_of`, termasuk tiri/angkat/wali). */
async function linkedParentIds(memberId: string): Promise<string[]> {
  return (await edgesAround([memberId]))
    .filter((e) => e.type === 'parent_of' && e.b === memberId)
    .map((e) => e.a)
}

/** Daftar persetujuan (riwayat lengkap, terbaru dulu). */
export async function listConsents(branchId: string, memberId: string): Promise<ConsentView[]> {
  if (!(await getMember(branchId, memberId))) return []
  if (getEnv().USE_MOCK_DATA) {
    const out: ConsentView[] = []
    for (const c of mockConsents.filter((x) => x.memberId === memberId)) {
      const by = c.grantedBy ? await getMember(branchId, c.grantedBy) : null
      out.push({
        id: c.id,
        purpose: c.purpose,
        method: c.method,
        grantedByName: by?.fullName ?? null,
        grantedAt: c.grantedAt,
        withdrawnAt: c.withdrawnAt,
      })
    }
    return out.sort((a, b) => b.grantedAt.localeCompare(a.grantedAt))
  }
  const r = await getPool().query(
    `SELECT c.id, c.purpose, c.method, c.granted_at, c.withdrawn_at, g.full_name AS by_name
       FROM consents c LEFT JOIN members g ON g.id = c.granted_by
      WHERE c.member_id = $1 ORDER BY c.granted_at DESC, c.id`,
    [memberId],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    purpose: x.purpose as ConsentPurpose,
    method: x.method as ConsentMethod,
    grantedByName: x.by_name ? String(x.by_name) : null,
    grantedAt: new Date(x.granted_at as string | Date).toISOString(),
    withdrawnAt: x.withdrawn_at ? new Date(x.withdrawn_at as string | Date).toISOString() : null,
  }))
}

/**
 * Catat persetujuan. Anak (<18) wajib disetujui orang tua/wali yang tertaut di family tree; dewasa menyetujui
 * sendiri (security.md §4). Satu persetujuan aktif per tujuan.
 */
export async function grantConsent(
  branchId: string,
  memberId: string,
  input: ConsentInput,
  recordedBy: string,
  now = new Date(),
): Promise<GrantResult> {
  const member = await getMember(branchId, memberId)
  if (!member) return 'not_found'
  if (getEnv().USE_MOCK_DATA) await seedMock(branchId)
  const parents = await linkedParentIds(memberId)
  const problem = consentProblem(member, input.grantedBy, parents, now)
  if (problem) return problem

  if (getEnv().USE_MOCK_DATA) {
    if (
      mockConsents.some(
        (c) => c.memberId === memberId && c.purpose === input.purpose && !c.withdrawnAt,
      )
    )
      return 'already'
    mockConsents.push({
      id: randomUUID(),
      memberId,
      purpose: input.purpose,
      method: input.method,
      grantedBy: input.grantedBy,
      grantedByName: null,
      grantedAt: now.toISOString(),
      withdrawnAt: null,
    })
    return 'ok'
  }
  const r = await getPool().query(
    `INSERT INTO consents (member_id, purpose, method, granted_by, recorded_by, granted_at)
     VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (member_id, purpose) WHERE withdrawn_at IS NULL DO NOTHING RETURNING id`,
    [memberId, input.purpose, input.method, input.grantedBy, recordedBy, now.toISOString()],
  )
  return r.rows.length ? 'ok' : 'already'
}

/** Tarik persetujuan (riwayat tetap tersimpan). `false` bila tidak ada yang aktif. */
export async function withdrawConsent(
  branchId: string,
  memberId: string,
  consentId: string,
  now = new Date(),
): Promise<boolean> {
  if (!(await getMember(branchId, memberId))) return false
  if (getEnv().USE_MOCK_DATA) {
    const c = mockConsents.find(
      (x) => x.id === consentId && x.memberId === memberId && !x.withdrawnAt,
    )
    if (!c) return false
    c.withdrawnAt = now.toISOString()
    return true
  }
  const r = await getPool().query(
    `UPDATE consents SET withdrawn_at = GREATEST($3::timestamptz, granted_at)
      WHERE id = $1 AND member_id = $2 AND withdrawn_at IS NULL RETURNING id`,
    [consentId, memberId, now.toISOString()],
  )
  return r.rows.length > 0
}

/** Tarik semua persetujuan aktif satu jemaat (dipakai saat anonimkan). Riwayat baris tetap. */
export async function withdrawAllConsents(memberId: string, now = new Date()): Promise<void> {
  if (getEnv().USE_MOCK_DATA) {
    for (const c of mockConsents)
      if (c.memberId === memberId && !c.withdrawnAt) c.withdrawnAt = now.toISOString()
    return
  }
  await getPool().query(
    `UPDATE consents SET withdrawn_at = GREATEST($2::timestamptz, granted_at) WHERE member_id = $1 AND withdrawn_at IS NULL`,
    [memberId, now.toISOString()],
  )
}

/** Mode mock saja: bersihkan hubungan & persetujuan orang yang dihapus. Di Postgres ini dikerjakan ON DELETE CASCADE. */
export function forgetMockMember(memberId: string): void {
  if (!getEnv().USE_MOCK_DATA) return
  for (let i = mockEdges.length - 1; i >= 0; i--)
    if (mockEdges[i].a === memberId || mockEdges[i].b === memberId) mockEdges.splice(i, 1)
  for (let i = mockConsents.length - 1; i >= 0; i--) {
    if (mockConsents[i].memberId === memberId) mockConsents.splice(i, 1)
    else if (mockConsents[i].grantedBy === memberId) mockConsents[i].grantedBy = null
  }
}

/**
 * Dari `memberIds`, siapa yang punya persetujuan aktif (belum ditarik) untuk tujuan itu. Dipakai menyaring data
 * yang tampil publik; anak hanya punya persetujuan bila sudah dicatat dari wali tertaut.
 */
export async function consentedMemberIds(
  memberIds: string[],
  purpose: ConsentPurpose,
): Promise<Set<string>> {
  if (memberIds.length === 0) return new Set()
  if (getEnv().USE_MOCK_DATA)
    return new Set(
      mockConsents
        .filter((c) => c.purpose === purpose && !c.withdrawnAt && memberIds.includes(c.memberId))
        .map((c) => c.memberId),
    )
  const r = await getPool().query(
    `SELECT DISTINCT member_id FROM consents
      WHERE purpose = $1 AND withdrawn_at IS NULL AND member_id = ANY ($2::uuid[])`,
    [purpose, memberIds],
  )
  return new Set(r.rows.map((x) => String(x.member_id)))
}
