import { randomUUID } from 'node:crypto'
import { hashToken, isTokenShape, LINK_TTL_DAYS, newToken } from '@/lib/devices/token'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'

export type DeviceInfo = { id: string; memberId: string; branchId: string }
export type DeviceListItem = { id: string; createdAt: string }

// Mode mock: di memori. Token mentah tidak pernah disimpan atau di-log.
type MockLink = {
  memberId: string
  branchId: string
  hash: string
  expiresAt: number
  usedAt: number | null
}
type MockDevice = DeviceInfo & { hash: string; createdAt: string; revoked: boolean }
const links: MockLink[] = []
const devices: MockDevice[] = []
const blockouts: { memberId: string; date: string }[] = []
type MockPush = { deviceId: string; endpoint: string; p256dh: string; auth: string }
const pushes: MockPush[] = []

/** Hanya untuk tes. */
export function resetMockDevices() {
  links.length = 0
  devices.length = 0
  blockouts.length = 0
  pushes.length = 0
}
const isMock = () => getEnv().USE_MOCK_DATA
const dropPush = (deviceIds: string[]) => {
  for (let i = pushes.length - 1; i >= 0; i--)
    if (deviceIds.includes(pushes[i].deviceId)) pushes.splice(i, 1)
}

/** Buat tautan sekali pakai (berlaku 7 hari); tautan lama yang belum dipakai untuk orang itu dibatalkan. */
export async function createLink(
  branchId: string,
  memberId: string,
  createdBy: string,
  now = new Date(),
): Promise<{ token: string; expiresAt: string }> {
  const token = newToken()
  const hash = hashToken(token)
  const expires = new Date(now.getTime() + LINK_TTL_DAYS * 86_400_000)
  if (isMock()) {
    for (let i = links.length - 1; i >= 0; i--)
      if (links[i].memberId === memberId && links[i].usedAt === null) links.splice(i, 1)
    links.push({ memberId, branchId, hash, expiresAt: expires.getTime(), usedAt: null })
    return { token, expiresAt: expires.toISOString() }
  }
  const pg = getPool()
  await pg.query('DELETE FROM device_links WHERE member_id = $1 AND used_at IS NULL', [memberId])
  await pg.query(
    `INSERT INTO device_links (member_id, branch_id, token_hash, created_by, created_at, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [memberId, branchId, hash, createdBy, now.toISOString(), expires.toISOString()],
  )
  return { token, expiresAt: expires.toISOString() }
}

/** Apakah tautan masih berlaku — tanpa memakainya (aman dari pratinjau/prefetch). */
export async function peekLink(token: string, now = new Date()): Promise<boolean> {
  if (!isTokenShape(token)) return false
  const hash = hashToken(token)
  if (isMock())
    return links.some((l) => l.hash === hash && l.usedAt === null && l.expiresAt > now.getTime())
  const r = await getPool().query(
    'SELECT 1 FROM device_links WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $2',
    [hash, now.toISOString()],
  )
  return r.rows.length > 0
}

/** Pakai tautan (sekali): kembalikan token perangkat baru, atau `null` bila tak berlaku/sudah dipakai. */
export async function redeemLink(token: string, now = new Date()): Promise<string | null> {
  if (!isTokenShape(token)) return null
  const hash = hashToken(token)
  const deviceToken = newToken()
  const deviceHash = hashToken(deviceToken)
  if (isMock()) {
    const l = links.find((x) => x.hash === hash && x.usedAt === null && x.expiresAt > now.getTime())
    if (!l) return null
    l.usedAt = now.getTime()
    devices.push({
      id: randomUUID(),
      memberId: l.memberId,
      branchId: l.branchId,
      hash: deviceHash,
      createdAt: now.toISOString(),
      revoked: false,
    })
    return deviceToken
  }
  // Satu pernyataan: menandai tautan terpakai dan membuat perangkat secara atomik.
  const r = await getPool().query(
    `WITH l AS (
       UPDATE device_links SET used_at = $3
        WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $3
        RETURNING member_id, branch_id
     )
     INSERT INTO devices (member_id, branch_id, token_hash, created_at)
     SELECT member_id, branch_id, $2, $3 FROM l RETURNING id`,
    [hash, deviceHash, now.toISOString()],
  )
  return r.rows.length > 0 ? deviceToken : null
}

/** Perangkat dari token cookie; `null` bila tidak dikenal atau sudah dicabut. */
export async function getDevice(token: string | undefined): Promise<DeviceInfo | null> {
  if (!isTokenShape(token)) return null
  const hash = hashToken(token)
  if (isMock()) {
    const d = devices.find((x) => x.hash === hash && !x.revoked)
    return d ? { id: d.id, memberId: d.memberId, branchId: d.branchId } : null
  }
  const r = await getPool().query(
    'SELECT id, member_id, branch_id FROM devices WHERE token_hash = $1 AND revoked_at IS NULL',
    [hash],
  )
  const x = r.rows[0]
  return x
    ? { id: String(x.id), memberId: String(x.member_id), branchId: String(x.branch_id) }
    : null
}

/** Perangkat aktif seorang jemaat (untuk pengurus). */
export async function listDevices(memberId: string): Promise<DeviceListItem[]> {
  if (isMock())
    return devices
      .filter((d) => d.memberId === memberId && !d.revoked)
      .map((d) => ({ id: d.id, createdAt: d.createdAt }))
  const r = await getPool().query(
    'SELECT id, created_at FROM devices WHERE member_id = $1 AND revoked_at IS NULL ORDER BY created_at, id',
    [memberId],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    createdAt: new Date(x.created_at as string | Date).toISOString(),
  }))
}

/** Cabut satu perangkat milik jemaat di cabang itu. */
export async function revokeDevice(
  branchId: string,
  memberId: string,
  id: string,
): Promise<boolean> {
  if (isMock()) {
    const d = devices.find(
      (x) => x.id === id && x.memberId === memberId && x.branchId === branchId && !x.revoked,
    )
    if (!d) return false
    d.revoked = true
    dropPush([d.id])
    return true
  }
  const r = await getPool().query(
    `UPDATE devices SET revoked_at = now()
      WHERE id = $1 AND member_id = $2 AND branch_id = $3 AND revoked_at IS NULL RETURNING id`,
    [id, memberId, branchId],
  )
  if (r.rows.length > 0) await getPool().query('DELETE FROM device_push WHERE device_id = $1', [id])
  return r.rows.length > 0
}

/** Perangkat memutus dirinya sendiri. */
export async function revokeSelf(id: string): Promise<void> {
  if (isMock()) {
    const d = devices.find((x) => x.id === id)
    if (d) d.revoked = true
    dropPush([id])
    return
  }
  await getPool().query(
    'UPDATE devices SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL',
    [id],
  )
  await getPool().query('DELETE FROM device_push WHERE device_id = $1', [id])
}

/**
 * Cabut semua akses perangkat seseorang (dianonimkan: di semua cabang; diarsipkan: hanya cabang itu) dan
 * batalkan tautan yang belum dipakai. Tanggal berhalangan ikut dihapus bila `all`.
 */
export async function revokeAccess(memberId: string, branchId: string | null): Promise<void> {
  if (isMock()) {
    for (const d of devices)
      if (d.memberId === memberId && (!branchId || d.branchId === branchId)) {
        d.revoked = true
        dropPush([d.id])
      }
    for (let i = links.length - 1; i >= 0; i--)
      if (links[i].memberId === memberId && (!branchId || links[i].branchId === branchId))
        links.splice(i, 1)
    if (!branchId)
      for (let i = blockouts.length - 1; i >= 0; i--)
        if (blockouts[i].memberId === memberId) blockouts.splice(i, 1)
    return
  }
  const pg = getPool()
  await pg.query(
    `DELETE FROM device_push WHERE device_id IN
       (SELECT id FROM devices WHERE member_id = $1 AND ($2::uuid IS NULL OR branch_id = $2))`,
    [memberId, branchId],
  )
  await pg.query(
    `UPDATE devices SET revoked_at = now() WHERE member_id = $1 AND revoked_at IS NULL AND ($2::uuid IS NULL OR branch_id = $2)`,
    [memberId, branchId],
  )
  await pg.query(
    `DELETE FROM device_links WHERE member_id = $1 AND ($2::uuid IS NULL OR branch_id = $2)`,
    [memberId, branchId],
  )
  if (!branchId) await pg.query('DELETE FROM blockouts WHERE member_id = $1', [memberId])
}

export async function listBlockouts(memberId: string, from: string): Promise<string[]> {
  if (isMock())
    return blockouts
      .filter((b) => b.memberId === memberId && b.date >= from)
      .map((b) => b.date)
      .sort()
  const r = await getPool().query(
    'SELECT on_date::text AS d FROM blockouts WHERE member_id = $1 AND on_date >= $2 ORDER BY on_date',
    [memberId, from],
  )
  return r.rows.map((x) => String(x.d))
}

export async function addBlockout(memberId: string, date: string): Promise<boolean> {
  if (isMock()) {
    if (blockouts.some((b) => b.memberId === memberId && b.date === date)) return false
    blockouts.push({ memberId, date })
    return true
  }
  const r = await getPool().query(
    'INSERT INTO blockouts (member_id, on_date) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING member_id',
    [memberId, date],
  )
  return r.rows.length > 0
}

export async function removeBlockout(memberId: string, date: string): Promise<boolean> {
  if (isMock()) {
    const i = blockouts.findIndex((b) => b.memberId === memberId && b.date === date)
    if (i < 0) return false
    blockouts.splice(i, 1)
    return true
  }
  const r = await getPool().query(
    'DELETE FROM blockouts WHERE member_id = $1 AND on_date = $2 RETURNING member_id',
    [memberId, date],
  )
  return r.rows.length > 0
}

/** Siapa saja (dari `memberIds`) yang berhalangan pada tanggal itu — untuk peringatan di jadwal pengurus. */
export async function blockedOn(memberIds: string[], date: string): Promise<Set<string>> {
  if (memberIds.length === 0) return new Set()
  if (isMock())
    return new Set(
      blockouts
        .filter((b) => b.date === date && memberIds.includes(b.memberId))
        .map((b) => b.memberId),
    )
  const r = await getPool().query(
    'SELECT member_id FROM blockouts WHERE on_date = $1 AND member_id = ANY ($2::uuid[])',
    [date, memberIds],
  )
  return new Set(r.rows.map((x) => String(x.member_id)))
}

/** Tanggal → anggota (dari `memberIds`) yang berhalangan dalam rentang itu. */
export async function blockedInRange(
  memberIds: string[],
  from: string,
  to: string,
): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {}
  if (memberIds.length === 0) return out
  const rows = isMock()
    ? blockouts
        .filter((b) => memberIds.includes(b.memberId) && b.date >= from && b.date <= to)
        .map((b) => ({ date: b.date, memberId: b.memberId }))
    : (
        await getPool().query(
          `SELECT on_date::text AS d, member_id FROM blockouts
            WHERE member_id = ANY ($1::uuid[]) AND on_date BETWEEN $2 AND $3`,
          [memberIds, from, to],
        )
      ).rows.map((x) => ({ date: String(x.d), memberId: String(x.member_id) }))
  for (const r of rows) (out[r.date] ??= []).push(r.memberId)
  return out
}

export type DevicePush = { endpoint: string; p256dh: string; auth: string }

/** Simpan langganan push perangkat ini (satu per perangkat; endpoint unik). Endpoint tidak pernah di-log. */
export async function saveDevicePush(deviceId: string, sub: DevicePush): Promise<void> {
  if (isMock()) {
    dropPush([deviceId])
    for (let i = pushes.length - 1; i >= 0; i--)
      if (pushes[i].endpoint === sub.endpoint) pushes.splice(i, 1)
    pushes.push({ deviceId, ...sub })
    return
  }
  const pg = getPool()
  await pg.query('DELETE FROM device_push WHERE endpoint = $1 AND device_id <> $2', [
    sub.endpoint,
    deviceId,
  ])
  await pg.query(
    `INSERT INTO device_push (device_id, endpoint, p256dh, auth) VALUES ($1, $2, $3, $4)
     ON CONFLICT (device_id) DO UPDATE SET endpoint = EXCLUDED.endpoint, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
    [deviceId, sub.endpoint, sub.p256dh, sub.auth],
  )
}

export async function removeDevicePush(deviceId: string): Promise<void> {
  if (isMock()) return dropPush([deviceId])
  await getPool().query('DELETE FROM device_push WHERE device_id = $1', [deviceId])
}

/** Endpoint mati (404/410) dibuang berdasarkan endpoint-nya. */
export async function removeDevicePushByEndpoint(endpoint: string): Promise<void> {
  if (isMock()) {
    for (let i = pushes.length - 1; i >= 0; i--)
      if (pushes[i].endpoint === endpoint) pushes.splice(i, 1)
    return
  }
  await getPool().query('DELETE FROM device_push WHERE endpoint = $1', [endpoint])
}

/** Langganan push semua perangkat aktif seorang jemaat. */
export async function listMemberPush(memberId: string): Promise<DevicePush[]> {
  if (isMock())
    return pushes
      .filter((p) =>
        devices.some((d) => d.id === p.deviceId && d.memberId === memberId && !d.revoked),
      )
      .map(({ endpoint, p256dh, auth }) => ({ endpoint, p256dh, auth }))
  const r = await getPool().query(
    `SELECT p.endpoint, p.p256dh, p.auth FROM device_push p JOIN devices d ON d.id = p.device_id
      WHERE d.member_id = $1 AND d.revoked_at IS NULL ORDER BY p.created_at, p.device_id`,
    [memberId],
  )
  return r.rows.map((x) => ({
    endpoint: String(x.endpoint),
    p256dh: String(x.p256dh),
    auth: String(x.auth),
  }))
}

/** Apakah perangkat ini sudah punya langganan pengingat. */
export async function hasDevicePush(deviceId: string): Promise<boolean> {
  if (isMock()) return pushes.some((p) => p.deviceId === deviceId)
  return (
    (await getPool().query('SELECT 1 FROM device_push WHERE device_id = $1', [deviceId])).rows
      .length > 0
  )
}
