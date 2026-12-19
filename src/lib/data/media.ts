import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { referencedSql } from '@/lib/media/references'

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

// --- Kebersihan media (D-75). Mode mock: tidak ada berkas yatim yang bisa dilacak (data demo hidup di memori
// banyak penyimpan terpisah dan berkasnya ikut hilang saat restart), jadi semua fungsi ini kosong.

export type MarkedMedia = { id: string; key: string; bytes: number; markedAt: Date }

/** Lepas tanda pada berkas yang ternyata dipakai lagi. Mengembalikan jumlahnya. */
export async function restoreReferencedMedia(): Promise<number> {
  if (getEnv().USE_MOCK_DATA) return 0
  const r = await getPool().query(
    `UPDATE media m SET marked_at = NULL
      WHERE m.marked_at IS NOT NULL AND (${referencedSql('m.id')}) RETURNING m.id`,
  )
  return r.rows.length
}

/** Tandai berkas yang tak dirujuk dan lebih tua dari `minAgeMs` (yang baru diunggah belum sempat dipasang). */
export async function markOrphanMedia(now: Date, minAgeMs: number): Promise<number> {
  if (getEnv().USE_MOCK_DATA) return 0
  const r = await getPool().query(
    `UPDATE media m SET marked_at = $1
      WHERE m.marked_at IS NULL
        AND m.created_at <= $1::timestamptz - ($2 * interval '1 millisecond')
        AND NOT (${referencedSql('m.id')}) RETURNING m.id`,
    [now.toISOString(), minAgeMs],
  )
  return r.rows.length
}

/** Berkas yang sudah ditandai ≥ `graceMs` dan tetap tak dirujuk: siap dihapus. */
export async function listExpiredMedia(
  now: Date,
  graceMs: number,
): Promise<{ id: string; key: string }[]> {
  if (getEnv().USE_MOCK_DATA) return []
  const r = await getPool().query(
    `SELECT m.id, m.key FROM media m
      WHERE m.marked_at IS NOT NULL
        AND m.marked_at <= $1::timestamptz - ($2 * interval '1 millisecond')
        AND NOT (${referencedSql('m.id')})`,
    [now.toISOString(), graceMs],
  )
  return r.rows.map((x) => ({ id: String(x.id), key: String(x.key) }))
}

/** Hapus baris metadata (isi berkas dihapus pemanggil dari penyimpanan lebih dulu). */
export async function deleteMediaRow(id: string): Promise<void> {
  if (getEnv().USE_MOCK_DATA) return
  await getPool().query('DELETE FROM media WHERE id = $1 AND marked_at IS NOT NULL', [id])
}

/** Daftar berkas yang ditandai, untuk halaman unduh cadangan Admin Gereja. */
export async function listMarkedMedia(): Promise<MarkedMedia[]> {
  if (getEnv().USE_MOCK_DATA) return []
  const r = await getPool().query(
    'SELECT id, key, bytes, marked_at FROM media WHERE marked_at IS NOT NULL ORDER BY marked_at, created_at',
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    key: String(x.key),
    bytes: Number(x.bytes),
    markedAt: new Date(x.marked_at as string),
  }))
}

/** Satu berkas yang ditandai (null bila tak ada atau tak ditandai): dasar unduhan, agar rute ini tak jadi pintu ke semua media. */
export async function getMarkedMedia(id: string): Promise<MarkedMedia | null> {
  return (await listMarkedMedia()).find((m) => m.id === id) ?? null
}
