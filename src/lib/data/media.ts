import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'

export type MediaRecord = { id: string; key: string; mime: string; width: number; height: number }

// Di globalThis: lihat catatan di `src/lib/storage`.
const g = globalThis as { __llMockMedia?: Map<string, MediaRecord> }
const mock = (g.__llMockMedia ??= new Map<string, MediaRecord>())

/** Hanya untuk tes. */
export function resetMockMedia() {
  mock.clear()
}

export async function createMedia(
  m: { key: string; width: number; height: number; bytes: number },
  createdBy: string | null,
): Promise<MediaRecord> {
  const rec = { key: m.key, mime: 'image/webp', width: m.width, height: m.height }
  if (getEnv().USE_MOCK_DATA) {
    const full = { id: randomUUID(), ...rec }
    mock.set(full.id, full)
    return full
  }
  const r = await getPool().query(
    `INSERT INTO media (key, mime, width, height, bytes, created_by)
     VALUES ($1, 'image/webp', $2, $3, $4, $5) RETURNING id`,
    [m.key, m.width, m.height, m.bytes, createdBy],
  )
  return { id: String(r.rows[0].id), ...rec }
}

export async function getMedia(id: string): Promise<MediaRecord | null> {
  if (getEnv().USE_MOCK_DATA) return mock.get(id) ?? null
  const r = await getPool().query('SELECT id, key, mime, width, height FROM media WHERE id = $1', [
    id,
  ])
  const x = r.rows[0]
  return x
    ? {
        id: String(x.id),
        key: String(x.key),
        mime: String(x.mime),
        width: Number(x.width),
        height: Number(x.height),
      }
    : null
}
