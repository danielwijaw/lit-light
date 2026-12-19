import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { hashToken, newToken } from '@/lib/devices/token'
import { getEnv } from '@/lib/env'
import { getRetention } from '@/lib/data/retention'
import { setMemberMilestone } from '@/lib/data/members'
import {
  DEFAULT_TYPES,
  isClosed,
  KIND_FIELD,
  NEXT_STATUS,
  REQUEST_THROTTLE_PER_MINUTE,
  type RequestInput,
  type RequestStatus,
  type TypeInput,
  type TypeKind,
} from '@/lib/services/schema'

export type ServiceType = {
  id: string
  name: string
  description: string
  leadDays: number
  checklist: string[]
  questions: string[]
  kind: TypeKind
  active: boolean
}
export type RequestRow = {
  id: string
  typeId: string
  typeName: string
  applicantName: string
  wa: string
  details: string
  answers: { q: string; a: string }[]
  preferredDate: string | null
  status: RequestStatus
  scheduledOn: string | null
  note: string
  checklist: string[]
  checked: number[]
  kind: TypeKind
  leadDays: number
  memberId: string | null
  child: { name: string; bornOn: string } | null
  createdAt: string
}
export type PublicStatus = {
  typeName: string
  status: RequestStatus
  scheduledOn: string | null
  createdAt: string
}

// Mode mock: di memori, per cabang. Data pemohon tidak pernah di-log.
type MockType = ServiceType & { branchId: string }
type MockRequest = RequestRow & { branchId: string; tokenHash: string; purgeAfter: number }
const types: MockType[] = []
const requests: MockRequest[] = []

/** Hanya untuk tes. */
export function resetMockServices() {
  types.length = 0
  requests.length = 0
}

const isMock = () => getEnv().USE_MOCK_DATA
const dateText = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v))
const iso = (v: unknown) => new Date(v as string | Date).toISOString()
const addDays = (from: Date, n: number) => new Date(from.getTime() + n * 86_400_000)
const addMonths = (from: Date, n: number) => {
  const d = new Date(from)
  d.setUTCMonth(d.getUTCMonth() + n)
  return d
}
const toType = (x: Record<string, unknown>): ServiceType => ({
  id: String(x.id),
  name: String(x.name),
  description: String(x.description),
  leadDays: Number(x.lead_days),
  checklist: x.checklist as string[],
  questions: x.questions as string[],
  kind: String(x.kind) as TypeKind,
  active: x.active === true,
})
const TYPE_COLS = 'id, name, description, lead_days, checklist, questions, kind, active'
const toRequest = (x: Record<string, unknown>): RequestRow => ({
  id: String(x.id),
  typeId: String(x.type_id),
  typeName: String(x.type_name),
  applicantName: String(x.applicant_name),
  wa: String(x.wa),
  details: String(x.details),
  answers: x.answers as { q: string; a: string }[],
  preferredDate: x.preferred_date ? dateText(x.preferred_date) : null,
  status: String(x.status) as RequestStatus,
  scheduledOn: x.scheduled_on ? dateText(x.scheduled_on) : null,
  note: String(x.note),
  checklist: x.checklist as string[],
  checked: x.checked as number[],
  kind: String(x.kind) as TypeKind,
  leadDays: Number(x.lead_days),
  memberId: x.member_id ? String(x.member_id) : null,
  child: x.child_name ? { name: String(x.child_name), bornOn: dateText(x.child_born_on) } : null,
  createdAt: iso(x.created_at),
})
const REQ_COLS = `id, type_id, type_name, applicant_name, wa, details, answers, preferred_date::text AS preferred_date,
  status, scheduled_on::text AS scheduled_on, note, checklist, checked, kind, lead_days, member_id,
  child_name, child_born_on::text AS child_born_on, created_at`
const strip = (r: MockRequest): RequestRow => ({
  id: r.id,
  typeId: r.typeId,
  typeName: r.typeName,
  applicantName: r.applicantName,
  wa: r.wa,
  details: r.details,
  answers: r.answers,
  preferredDate: r.preferredDate,
  status: r.status,
  scheduledOn: r.scheduledOn,
  note: r.note,
  checklist: r.checklist,
  checked: r.checked,
  kind: r.kind,
  leadDays: r.leadDays,
  memberId: r.memberId,
  child: r.child,
  createdAt: r.createdAt,
})
const plainType = (t: MockType): ServiceType => ({
  id: t.id,
  name: t.name,
  description: t.description,
  leadDays: t.leadDays,
  checklist: t.checklist,
  questions: t.questions,
  kind: t.kind,
  active: t.active,
})

/** Jenis layanan cabang, urut nama. `onlyActive` untuk formulir publik. */
export async function listTypes(branchId: string, onlyActive = false): Promise<ServiceType[]> {
  if (isMock())
    return types
      .filter((t) => t.branchId === branchId && (!onlyActive || t.active))
      .map(plainType)
      .sort((a, b) => a.name.localeCompare(b.name))
  const r = await getPool().query(
    `SELECT ${TYPE_COLS} FROM service_types WHERE branch_id = $1 ${onlyActive ? 'AND active' : ''} ORDER BY lower(name), id`,
    [branchId],
  )
  return r.rows.map(toType)
}

export async function getType(branchId: string, id: string): Promise<ServiceType | null> {
  if (isMock()) {
    const t = types.find((x) => x.id === id && x.branchId === branchId)
    return t ? plainType(t) : null
  }
  const r = await getPool().query(
    `SELECT ${TYPE_COLS} FROM service_types WHERE id = $1 AND branch_id = $2`,
    [id, branchId],
  )
  return r.rows[0] ? toType(r.rows[0]) : null
}

export async function createType(branchId: string, input: TypeInput): Promise<'ok' | 'exists'> {
  if (isMock()) {
    if (
      types.some(
        (t) => t.branchId === branchId && t.name.toLowerCase() === input.name.toLowerCase(),
      )
    )
      return 'exists'
    types.push({ id: randomUUID(), branchId, active: true, ...input })
    return 'ok'
  }
  const r = await getPool().query(
    `INSERT INTO service_types (branch_id, name, description, lead_days, checklist, questions, kind)
     VALUES ($1, $2, $3, $4, $5::text[], $6::text[], $7) ON CONFLICT DO NOTHING RETURNING id`,
    [
      branchId,
      input.name,
      input.description,
      input.leadDays,
      input.checklist,
      input.questions,
      input.kind,
    ],
  )
  return r.rows.length > 0 ? 'ok' : 'exists'
}

export async function updateType(
  branchId: string,
  id: string,
  input: TypeInput,
): Promise<'ok' | 'not_found' | 'exists'> {
  if (isMock()) {
    const t = types.find((x) => x.id === id && x.branchId === branchId)
    if (!t) return 'not_found'
    if (
      types.some(
        (x) =>
          x.id !== id &&
          x.branchId === branchId &&
          x.name.toLowerCase() === input.name.toLowerCase(),
      )
    )
      return 'exists'
    Object.assign(t, input)
    return 'ok'
  }
  try {
    const r = await getPool().query(
      `UPDATE service_types SET name = $3, description = $4, lead_days = $5, checklist = $6::text[], questions = $7::text[]
        WHERE id = $1 AND branch_id = $2 RETURNING id`,
      [
        id,
        branchId,
        input.name,
        input.description,
        input.leadDays,
        input.checklist,
        input.questions,
      ],
    )
    return r.rows.length > 0 ? 'ok' : 'not_found'
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return 'exists'
    throw e
  }
}

export async function setTypeActive(
  branchId: string,
  id: string,
  active: boolean,
): Promise<boolean> {
  if (isMock()) {
    const t = types.find((x) => x.id === id && x.branchId === branchId)
    if (!t) return false
    t.active = active
    return true
  }
  const r = await getPool().query(
    'UPDATE service_types SET active = $3 WHERE id = $1 AND branch_id = $2 RETURNING id',
    [id, branchId, active],
  )
  return r.rows.length > 0
}

/** Hapus jenis yang belum pernah dipakai; yang sudah punya pengajuan cukup dinonaktifkan. */
export async function deleteType(
  branchId: string,
  id: string,
): Promise<'ok' | 'not_found' | 'in_use'> {
  if (isMock()) {
    const i = types.findIndex((x) => x.id === id && x.branchId === branchId)
    if (i < 0) return 'not_found'
    if (requests.some((r) => r.typeId === id)) return 'in_use'
    types.splice(i, 1)
    return 'ok'
  }
  const pg = getPool()
  if (
    (await pg.query('SELECT 1 FROM service_requests WHERE type_id = $1 LIMIT 1', [id])).rows
      .length > 0
  )
    return 'in_use'
  const r = await pg.query(
    'DELETE FROM service_types WHERE id = $1 AND branch_id = $2 RETURNING id',
    [id, branchId],
  )
  return r.rows.length > 0 ? 'ok' : 'not_found'
}

/** Tambahkan contoh jenis layanan yang belum ada (nama yang sama dilewati). Mengembalikan jumlah yang ditambah. */
export async function seedDefaultTypes(branchId: string): Promise<number> {
  let added = 0
  for (const t of DEFAULT_TYPES) if ((await createType(branchId, t)) === 'ok') added++
  return added
}

/** Simpan pengajuan publik. Mengembalikan kode lacak sekali tampil; basis data hanya menyimpan hash-nya. */
export async function createRequest(
  branchId: string,
  typeId: string,
  input: RequestInput,
  now = new Date(),
): Promise<{ status: 'ok'; token: string } | { status: 'throttled' | 'not_found' }> {
  const type = (await getType(branchId, typeId)) ?? null
  if (!type || !type.active) return { status: 'not_found' }
  const token = newToken()
  const tokenHash = hashToken(token)
  const purgeAfter = addMonths(now, (await getRetention(branchId)).requestOpenMonths)
  if (isMock()) {
    const recent = requests.filter(
      (r) => r.branchId === branchId && now.getTime() - Date.parse(r.createdAt) < 60_000,
    )
    if (recent.length >= REQUEST_THROTTLE_PER_MINUTE) return { status: 'throttled' }
    requests.push({
      id: randomUUID(),
      branchId,
      typeId,
      typeName: type.name,
      applicantName: input.applicantName,
      wa: input.wa,
      details: input.details,
      answers: input.answers,
      preferredDate: input.preferredDate,
      status: 'diajukan',
      scheduledOn: null,
      note: '',
      checklist: type.checklist,
      checked: [],
      kind: type.kind,
      leadDays: type.leadDays,
      memberId: null,
      child: type.kind === 'anak' ? (input.child ?? null) : null,
      createdAt: now.toISOString(),
      tokenHash,
      purgeAfter: purgeAfter.getTime(),
    })
    return { status: 'ok', token }
  }
  const pg = getPool()
  const recent = await pg.query(
    `SELECT count(*)::int AS n FROM service_requests WHERE branch_id = $1 AND created_at > $2::timestamptz - interval '1 minute'`,
    [branchId, now.toISOString()],
  )
  if (Number(recent.rows[0].n) >= REQUEST_THROTTLE_PER_MINUTE) return { status: 'throttled' }
  await pg.query(
    `INSERT INTO service_requests (branch_id, type_id, type_name, applicant_name, wa, details, answers, preferred_date,
       checklist, token_hash, consent_at, created_at, updated_at, purge_after, kind, lead_days,
       child_name, child_born_on)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9::text[], $10, $11, $11, $11, $12, $13, $14, $15, $16)`,
    [
      branchId,
      typeId,
      type.name,
      input.applicantName,
      input.wa,
      input.details,
      JSON.stringify(input.answers),
      input.preferredDate,
      type.checklist,
      tokenHash,
      now.toISOString(),
      purgeAfter.toISOString(),
      type.kind,
      type.leadDays,
      type.kind === 'anak' ? (input.child?.name ?? null) : null,
      type.kind === 'anak' ? (input.child?.bornOn ?? null) : null,
    ],
  )
  return { status: 'ok', token }
}

/** Antrean cabang: yang masih berjalan dulu (terlama dulu), lalu yang ditutup (terbaru dulu), maks. 200. */
export async function listRequests(branchId: string): Promise<RequestRow[]> {
  if (isMock()) {
    const mine = requests.filter((r) => r.branchId === branchId).map(strip)
    const open = mine
      .filter((r) => !isClosed(r.status))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const done = mine
      .filter((r) => isClosed(r.status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return [...open, ...done].slice(0, 200)
  }
  const r = await getPool().query(
    `SELECT ${REQ_COLS} FROM service_requests WHERE branch_id = $1
      ORDER BY (status IN ('selesai', 'ditolak')), CASE WHEN status IN ('selesai', 'ditolak') THEN NULL ELSE created_at END,
               created_at DESC, id LIMIT 200`,
    [branchId],
  )
  return r.rows.map(toRequest)
}

export async function getRequest(branchId: string, id: string): Promise<RequestRow | null> {
  if (isMock()) {
    const r = requests.find((x) => x.id === id && x.branchId === branchId)
    return r ? strip(r) : null
  }
  const r = await getPool().query(
    `SELECT ${REQ_COLS} FROM service_requests WHERE id = $1 AND branch_id = $2`,
    [id, branchId],
  )
  return r.rows[0] ? toRequest(r.rows[0]) : null
}

/** Status untuk pemohon dari kode lacaknya: tanpa nama, WhatsApp, atau isi pengajuan. */
export async function getStatusByToken(token: string): Promise<PublicStatus | null> {
  const tokenHash = hashToken(token)
  if (isMock()) {
    const r = requests.find((x) => x.tokenHash === tokenHash)
    return r
      ? {
          typeName: r.typeName,
          status: r.status,
          scheduledOn: r.scheduledOn,
          createdAt: r.createdAt,
        }
      : null
  }
  const r = await getPool().query(
    `SELECT type_name, status, scheduled_on::text AS scheduled_on, created_at FROM service_requests WHERE token_hash = $1`,
    [tokenHash],
  )
  const x = r.rows[0]
  return x
    ? {
        typeName: String(x.type_name),
        status: String(x.status) as RequestStatus,
        scheduledOn: x.scheduled_on ? String(x.scheduled_on) : null,
        createdAt: iso(x.created_at),
      }
    : null
}

export type StatusResult = 'ok' | 'not_found' | 'bad_transition' | 'need_date'
/** Hasil penyelesaian: apakah tanggal di data jemaat terisi, sudah ada sebelumnya, atau tidak berlaku. */
export type Applied = 'filled' | 'already' | 'none'

/** Ubah status mengikuti alur; "dijadwalkan" wajib bertanggal. Menutup mempercepat penghapusan menjadi 90 hari. */
export async function setRequestStatus(
  branchId: string,
  id: string,
  status: RequestStatus,
  scheduledOn: string | null,
  now = new Date(),
): Promise<StatusResult> {
  const cur = await getRequest(branchId, id)
  if (!cur) return 'not_found'
  if (!NEXT_STATUS[cur.status].includes(status)) return 'bad_transition'
  if (status === 'dijadwalkan' && !scheduledOn) return 'need_date'
  const closing = isClosed(status)
  const purge = addDays(now, (await getRetention(branchId)).requestClosedDays)
  if (isMock()) {
    const r = requests.find((x) => x.id === id)!
    r.status = status
    if (status === 'dijadwalkan') r.scheduledOn = scheduledOn
    if (closing) r.purgeAfter = Math.min(r.purgeAfter, purge.getTime())
    return 'ok'
  }
  await getPool().query(
    `UPDATE service_requests SET status = $3,
            scheduled_on = CASE WHEN $3 = 'dijadwalkan' THEN $4::date ELSE scheduled_on END,
            closed_at = CASE WHEN $5 THEN $6::timestamptz ELSE closed_at END,
            purge_after = CASE WHEN $5 THEN LEAST(purge_after, $7::timestamptz) ELSE purge_after END,
            updated_at = $6
      WHERE id = $1 AND branch_id = $2`,
    [id, branchId, status, scheduledOn, closing, now.toISOString(), purge.toISOString()],
  )
  return 'ok'
}

/**
 * Setelah pengajuan selesai: bila ditautkan ke jemaat dan jenisnya baptis/sidi/nikah, isi tanggalnya di data
 * jemaat (tanggal jadwal, atau hari ini bila tak ada). Tidak menimpa tanggal yang sudah ada.
 */
export async function applyCompletion(
  branchId: string,
  id: string,
  now = new Date(),
): Promise<Applied> {
  const r = await getRequest(branchId, id)
  if (!r || r.status !== 'selesai' || !r.memberId || r.kind === 'lainnya' || r.kind === 'anak')
    return 'none'
  const date = r.scheduledOn ?? now.toISOString().slice(0, 10)
  const res = await setMemberMilestone(branchId, r.memberId, KIND_FIELD[r.kind], date)
  return res === 'ok' ? 'filled' : res === 'already' ? 'already' : 'none'
}

/** Catatan internal + centang syarat (indeks sah saja). */
export async function saveRequestNotes(
  branchId: string,
  id: string,
  note: string,
  checked: number[],
): Promise<boolean> {
  const cur = await getRequest(branchId, id)
  if (!cur) return false
  const ok = [...new Set(checked)]
    .filter((i) => Number.isInteger(i) && i >= 0 && i < cur.checklist.length)
    .sort((a, b) => a - b)
  if (isMock()) {
    const r = requests.find((x) => x.id === id)!
    r.note = note
    r.checked = ok
    return true
  }
  await getPool().query(
    'UPDATE service_requests SET note = $3, checked = $4::int[], updated_at = now() WHERE id = $1 AND branch_id = $2',
    [id, branchId, note, ok],
  )
  return true
}

/** Hapus pengajuan yang lewat masa simpan. Mengembalikan jumlah yang dihapus. */
export async function purgeExpiredRequests(now = new Date()): Promise<number> {
  if (isMock()) {
    let n = 0
    for (let i = requests.length - 1; i >= 0; i--)
      if (requests[i].purgeAfter <= now.getTime()) {
        requests.splice(i, 1)
        n++
      }
    return n
  }
  const r = await getPool().query(
    'DELETE FROM service_requests WHERE purge_after <= $1 RETURNING id',
    [now.toISOString()],
  )
  return r.rows.length
}

/** Tautkan pengajuan ke satu jemaat (atau lepas dengan `null`). Pemanggil sudah memastikan jemaat ada di cabang. */
export async function linkRequestMember(
  branchId: string,
  id: string,
  memberId: string | null,
): Promise<boolean> {
  if (!(await getRequest(branchId, id))) return false
  if (isMock()) {
    requests.find((x) => x.id === id)!.memberId = memberId
    return true
  }
  await getPool().query(
    'UPDATE service_requests SET member_id = $3, updated_at = now() WHERE id = $1 AND branch_id = $2',
    [id, branchId, memberId],
  )
  return true
}

/** Jumlah pengajuan baru yang belum disentuh (untuk penanda di dasbor). */
export async function countNewRequests(branchId: string): Promise<number> {
  if (isMock())
    return requests.filter((r) => r.branchId === branchId && r.status === 'diajukan').length
  const r = await getPool().query(
    `SELECT count(*)::int AS n FROM service_requests WHERE branch_id = $1 AND status = 'diajukan'`,
    [branchId],
  )
  return Number(r.rows[0].n)
}
