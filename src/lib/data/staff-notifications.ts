import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'

export type StaffNotification = {
  id: string
  kind: string
  title: string
  body: string
  url: string
  createdAt: string
  read: boolean
}
export type NewNotification = {
  userId: string
  branchId: string | null
  kind: string
  title: string
  body: string
  url: string
}
export type StaffSubscription = { endpoint: string; p256dh: string; auth: string }

// Mode mock: di memori, hilang saat server restart.
type MockRow = NewNotification & { id: string; createdAt: Date; readAt: Date | null }
const rows: MockRow[] = []
const subs: (StaffSubscription & { userId: string })[] = []

/** Hanya untuk tes. */
export function resetMockStaffNotifications() {
  rows.length = 0
  subs.length = 0
}

const mock = () => getEnv().USE_MOCK_DATA

export async function createNotifications(items: NewNotification[]): Promise<void> {
  if (items.length === 0) return
  if (mock()) {
    for (const n of items)
      rows.push({ ...n, id: randomUUID(), createdAt: new Date(), readAt: null })
    return
  }
  const pool = getPool()
  for (const n of items)
    await pool.query(
      `INSERT INTO staff_notifications (user_id, branch_id, kind, title, body, url)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [n.userId, n.branchId, n.kind, n.title, n.body, n.url],
    )
}

/** Terbaru lebih dulu, hanya milik `userId`. */
export async function listNotifications(userId: string, limit = 50): Promise<StaffNotification[]> {
  const take = Math.min(Math.max(Math.trunc(limit), 1), 100)
  if (mock())
    return rows
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, take)
      .map((r) => ({
        id: r.id,
        kind: r.kind,
        title: r.title,
        body: r.body,
        url: r.url,
        createdAt: r.createdAt.toISOString(),
        read: r.readAt !== null,
      }))
  const r = await getPool().query(
    `SELECT id, kind, title, body, url, created_at, read_at FROM staff_notifications
      WHERE user_id = $1 ORDER BY created_at DESC, id LIMIT $2`,
    [userId, take],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    kind: String(x.kind),
    title: String(x.title),
    body: String(x.body),
    url: String(x.url),
    createdAt: new Date(x.created_at as string | Date).toISOString(),
    read: x.read_at !== null,
  }))
}

export async function countUnread(userId: string): Promise<number> {
  if (mock()) return rows.filter((r) => r.userId === userId && r.readAt === null).length
  const r = await getPool().query(
    'SELECT count(*)::int AS n FROM staff_notifications WHERE user_id = $1 AND read_at IS NULL',
    [userId],
  )
  return Number(r.rows[0]?.n ?? 0)
}

/** Menandai satu notifikasi milik `userId` (milik orang lain tidak tersentuh). */
export async function markRead(userId: string, id: string): Promise<boolean> {
  if (mock()) {
    const row = rows.find((r) => r.id === id && r.userId === userId && r.readAt === null)
    if (!row) return false
    row.readAt = new Date()
    return true
  }
  const r = await getPool().query(
    `UPDATE staff_notifications SET read_at = now()
      WHERE id = $1 AND user_id = $2 AND read_at IS NULL RETURNING id`,
    [id, userId],
  )
  return r.rows.length > 0
}

export async function markAllRead(userId: string): Promise<number> {
  if (mock()) {
    const open = rows.filter((r) => r.userId === userId && r.readAt === null)
    for (const r of open) r.readAt = new Date()
    return open.length
  }
  const r = await getPool().query(
    `UPDATE staff_notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL RETURNING id`,
    [userId],
  )
  return r.rows.length
}

/** Notifikasi lebih dari 90 hari dibuang (dipanggil cron harian). */
export const NOTIFICATION_RETENTION_DAYS = 90
export async function purgeOldNotifications(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - NOTIFICATION_RETENTION_DAYS * 86_400_000)
  if (mock()) {
    const keep = rows.filter((r) => r.createdAt >= cutoff)
    const removed = rows.length - keep.length
    rows.length = 0
    rows.push(...keep)
    return removed
  }
  const r = await getPool().query(
    'DELETE FROM staff_notifications WHERE created_at < $1::timestamptz RETURNING id',
    [cutoff.toISOString()],
  )
  return r.rows.length
}

/** Simpan/perbarui langganan push perangkat ini untuk `userId` (kunci = endpoint; pindah akun memindahkannya). */
export async function upsertStaffSubscription(
  userId: string,
  sub: StaffSubscription,
): Promise<void> {
  if (mock()) {
    const i = subs.findIndex((s) => s.endpoint === sub.endpoint)
    if (i >= 0) subs.splice(i, 1)
    subs.push({ userId, ...sub })
    return
  }
  await getPool().query(
    `INSERT INTO staff_push_subscriptions (user_id, endpoint, p256dh, auth) VALUES ($1, $2, $3, $4)
     ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh,
       auth = EXCLUDED.auth, updated_at = now()`,
    [userId, sub.endpoint, sub.p256dh, sub.auth],
  )
}

/** Hanya langganan milik `userId` yang bisa dilepas oleh pemiliknya. */
export async function removeStaffSubscription(userId: string, endpoint: string): Promise<boolean> {
  if (mock()) {
    const i = subs.findIndex((s) => s.endpoint === endpoint && s.userId === userId)
    if (i < 0) return false
    subs.splice(i, 1)
    return true
  }
  const r = await getPool().query(
    'DELETE FROM staff_push_subscriptions WHERE endpoint = $1 AND user_id = $2 RETURNING id',
    [endpoint, userId],
  )
  return r.rows.length > 0
}

/** Dipakai pengirim ketika push service menjawab 404/410: buang tanpa memeriksa pemilik. */
export async function dropStaffSubscription(endpoint: string): Promise<void> {
  if (mock()) {
    const i = subs.findIndex((s) => s.endpoint === endpoint)
    if (i >= 0) subs.splice(i, 1)
    return
  }
  await getPool().query('DELETE FROM staff_push_subscriptions WHERE endpoint = $1', [endpoint])
}

export async function listStaffSubscriptions(userIds: string[]): Promise<StaffSubscription[]> {
  if (userIds.length === 0) return []
  if (mock())
    return subs
      .filter((s) => userIds.includes(s.userId))
      .map(({ endpoint, p256dh, auth }) => ({ endpoint, p256dh, auth }))
  const r = await getPool().query(
    `SELECT endpoint, p256dh, auth FROM staff_push_subscriptions
      WHERE user_id = ANY($1::text[]) ORDER BY created_at, id`,
    [userIds],
  )
  return r.rows.map((x) => ({
    endpoint: String(x.endpoint),
    p256dh: String(x.p256dh),
    auth: String(x.auth),
  }))
}

export async function hasStaffSubscription(userId: string): Promise<boolean> {
  return (await listStaffSubscriptions([userId])).length > 0
}
