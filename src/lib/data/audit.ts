import { z } from 'zod'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'

// Audit log tidak boleh memuat data pribadi (AGENTS.md §4): hanya id/kode dan nilai primitif.
const PII_KEY = /name|nama|email|phone|telp|hp|wa|whatsapp|address|alamat|nik|birth|lahir/i

const entrySchema = z.object({
  actorUserId: z.string().min(1).max(100).nullable(),
  action: z
    .string()
    .regex(/^[a-z]+(\.[a-z_]+)+$/, 'format aksi: domain.nama_aksi')
    .max(80),
  targetType: z.string().max(60).nullable().default(null),
  targetId: z.string().max(100).nullable().default(null),
  branchId: z.uuid().nullable().default(null),
  details: z
    .record(z.string().max(40), z.union([z.string().max(200), z.number(), z.boolean(), z.null()]))
    .refine(
      (d) => Object.keys(d).every((k) => !PII_KEY.test(k)),
      'kunci rincian terlihat seperti data pribadi',
    )
    .default({}),
})

export type AuditEntry = z.input<typeof entrySchema>
export type AuditRecord = {
  at: string
  actorUserId: string | null
  action: string
  targetType: string | null
  targetId: string | null
  branchId: string | null
}

// Mode mock: disimpan di memori (hilang saat server restart), dibatasi agar tidak membengkak.
const MOCK_LIMIT = 200
const mockStore: AuditRecord[] = []

export async function recordAudit(input: AuditEntry): Promise<void> {
  const entry = entrySchema.parse(input)

  if (getEnv().USE_MOCK_DATA) {
    mockStore.unshift({
      at: new Date().toISOString(),
      actorUserId: entry.actorUserId,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      branchId: entry.branchId,
    })
    mockStore.length = Math.min(mockStore.length, MOCK_LIMIT)
    return
  }

  await getPool().query(
    `INSERT INTO audit_log (actor_user_id, action, target_type, target_id, branch_id, details)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      entry.actorUserId,
      entry.action,
      entry.targetType,
      entry.targetId,
      entry.branchId,
      JSON.stringify(entry.details),
    ],
  )
}

/** Terbaru lebih dulu. Pemanggil wajib sudah memeriksa izin `audit.read`. */
export async function listAudit(limit = 10, offset = 0): Promise<AuditRecord[]> {
  const take = Math.min(Math.max(Math.trunc(limit), 1), 100)
  const skip = Math.max(Math.trunc(offset), 0)
  if (getEnv().USE_MOCK_DATA) return mockStore.slice(skip, skip + take)

  const result = await getPool().query(
    `SELECT at, actor_user_id, action, target_type, target_id, branch_id
       FROM audit_log ORDER BY at DESC, id DESC LIMIT $1 OFFSET $2`,
    [take, skip],
  )
  return result.rows.map((r) => ({
    at: new Date(r.at as string | Date).toISOString(),
    actorUserId: r.actor_user_id === null ? null : String(r.actor_user_id),
    action: String(r.action),
    targetType: r.target_type === null ? null : String(r.target_type),
    targetId: r.target_id === null ? null : String(r.target_id),
    branchId: r.branch_id === null ? null : String(r.branch_id),
  }))
}

export async function countAudit(): Promise<number> {
  if (getEnv().USE_MOCK_DATA) return mockStore.length
  const r = await getPool().query('SELECT count(*)::int AS n FROM audit_log')
  return Number(r.rows[0]?.n ?? 0)
}

/** Hanya untuk tes. */
export function resetMockAudit() {
  mockStore.length = 0
}
