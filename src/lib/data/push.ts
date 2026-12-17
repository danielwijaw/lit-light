import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import type { PushSubscriptionInput, Topic } from '@/lib/push/schema'

export type StoredSubscription = {
  endpoint: string
  p256dh: string
  auth: string
  topics: Topic[]
}

// Mode mock: di memori. Endpoint langganan tidak pernah di-log.
type MockSub = StoredSubscription & { branchId: string; createdAt: number }
const subs: MockSub[] = []
const dispatched = new Set<string>()

/** Hanya untuk tes. */
export function resetMockPush() {
  subs.length = 0
  dispatched.clear()
}

/** Batas global per cabang per menit (pengganti rate limit per IP agar IP tidak disimpan). */
export const SUBSCRIBE_THROTTLE_PER_MINUTE = 30

/** Simpan atau perbarui langganan (kunci = endpoint). `throttled` bila terlalu ramai. */
export async function upsertSubscription(
  branchId: string,
  input: PushSubscriptionInput,
  now = new Date(),
): Promise<'ok' | 'throttled'> {
  if (getEnv().USE_MOCK_DATA) {
    const existing = subs.find((s) => s.endpoint === input.endpoint)
    if (existing) {
      existing.p256dh = input.keys.p256dh
      existing.auth = input.keys.auth
      existing.topics = input.topics
      existing.branchId = branchId
      return 'ok'
    }
    const recent = subs.filter(
      (s) => s.branchId === branchId && now.getTime() - s.createdAt < 60_000,
    )
    if (recent.length >= SUBSCRIBE_THROTTLE_PER_MINUTE) return 'throttled'
    subs.push({
      branchId,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      topics: input.topics,
      createdAt: now.getTime(),
    })
    return 'ok'
  }
  const pool = getPool()
  const recent = await pool.query(
    `SELECT count(*)::int AS n FROM push_subscriptions
      WHERE branch_id = $1 AND created_at > $2::timestamptz - interval '1 minute'`,
    [branchId, now.toISOString()],
  )
  const known = await pool.query('SELECT 1 FROM push_subscriptions WHERE endpoint = $1', [
    input.endpoint,
  ])
  if (known.rows.length === 0 && Number(recent.rows[0].n) >= SUBSCRIBE_THROTTLE_PER_MINUTE)
    return 'throttled'
  await pool.query(
    `INSERT INTO push_subscriptions (branch_id, endpoint, p256dh, auth, topics, created_at)
     VALUES ($1, $2, $3, $4, $5::text[], $6)
     ON CONFLICT (endpoint) DO UPDATE SET branch_id = EXCLUDED.branch_id, p256dh = EXCLUDED.p256dh,
       auth = EXCLUDED.auth, topics = EXCLUDED.topics, updated_at = now()`,
    [branchId, input.endpoint, input.keys.p256dh, input.keys.auth, input.topics, now.toISOString()],
  )
  return 'ok'
}

/** Hapus langganan (berhenti, atau push service menjawab 404/410). */
export async function removeSubscription(endpoint: string): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    const i = subs.findIndex((s) => s.endpoint === endpoint)
    if (i < 0) return false
    subs.splice(i, 1)
    return true
  }
  const r = await getPool().query(
    'DELETE FROM push_subscriptions WHERE endpoint = $1 RETURNING id',
    [endpoint],
  )
  return r.rows.length > 0
}

/** Langganan satu cabang untuk satu topik. */
export async function listSubscriptions(
  branchId: string,
  topic: Topic,
): Promise<StoredSubscription[]> {
  if (getEnv().USE_MOCK_DATA)
    return subs
      .filter((s) => s.branchId === branchId && s.topics.includes(topic))
      .map(({ endpoint, p256dh, auth, topics }) => ({ endpoint, p256dh, auth, topics }))
  const r = await getPool().query(
    `SELECT endpoint, p256dh, auth, topics FROM push_subscriptions
      WHERE branch_id = $1 AND $2 = ANY (topics) ORDER BY created_at, id`,
    [branchId, topic],
  )
  return r.rows.map((x) => ({
    endpoint: String(x.endpoint),
    p256dh: String(x.p256dh),
    auth: String(x.auth),
    topics: x.topics as string[] as Topic[],
  }))
}

/** Klaim hak mengirim `topic`/`ref` sekali saja. `false` bila sudah pernah dikirim. */
export async function claimDispatch(topic: string, ref: string): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    const key = `${topic}:${ref}`
    if (dispatched.has(key)) return false
    dispatched.add(key)
    return true
  }
  const r = await getPool().query(
    `INSERT INTO push_dispatches (topic, ref) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING ref`,
    [topic, ref],
  )
  return r.rows.length > 0
}

/** Lepas klaim bila pengiriman tidak jadi dilakukan (mis. gagal total) agar bisa dicoba lagi. */
export async function releaseDispatch(topic: string, ref: string): Promise<void> {
  if (getEnv().USE_MOCK_DATA) {
    dispatched.delete(`${topic}:${ref}`)
    return
  }
  await getPool().query('DELETE FROM push_dispatches WHERE topic = $1 AND ref = $2', [topic, ref])
}
