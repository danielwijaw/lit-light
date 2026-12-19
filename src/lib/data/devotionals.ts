import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import type { Devotional, DevotionalImage, DevotionalInput } from '@/lib/devotionals/schema'
import { jakartaDate } from '@/lib/weeks/content'

// Mode mock: di memori, satu renungan demo (fiktif) yang tayang hari ini.
const mock: Devotional[] = []
let seeded = false

function ensureSeed() {
  if (seeded) return
  seeded = true
  mock.push({
    id: '00000000-0000-4000-8000-0000000000d1',
    branchId: null,
    title: 'Cukup untuk hari ini',
    publishOn: jakartaDate(new Date()),
    verseRef: 'Mazmur 23:1',
    verseQuote: 'TUHAN adalah gembalaku, takkan kekurangan aku.',
    verseAttribution: 'Alkitab TB © LAI',
    body: 'Contoh renungan fiktif untuk demo. Gembala yang baik tahu apa yang kita butuhkan, bahkan sebelum kita memintanya.',
    author: 'Tim Renungan Demo',
    prayer: 'Tuhan, pakai hidupku hari ini menjadi terang kecil bagi orang di dekatku. Amin.',
    status: 'terbit',
    image: null,
  })
}

/** Hanya untuk tes. */
export function resetMockDevotionals() {
  mock.length = 0
  seeded = false
}

/** Isi renungan tanpa `scope` dan foto (cakupan dari izin; foto lewat parameter terpisah). */
const content = (i: DevotionalInput): Omit<Devotional, 'id' | 'branchId' | 'image'> => ({
  title: i.title,
  publishOn: i.publishOn,
  verseRef: i.verseRef,
  verseQuote: i.verseQuote,
  verseAttribution: i.verseAttribution,
  body: i.body,
  author: i.author,
  prayer: i.prayer,
  status: i.status,
})

const dateText = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v))
const toDevotional = (r: Record<string, unknown>): Devotional => ({
  id: String(r.id),
  branchId: r.branch_id === null ? null : String(r.branch_id),
  title: String(r.title),
  publishOn: dateText(r.publish_on),
  verseRef: String(r.verse_ref),
  verseQuote: String(r.verse_quote),
  verseAttribution: String(r.verse_attribution),
  body: String(r.body),
  author: String(r.author),
  prayer: String(r.prayer ?? ''),
  status: r.status === 'terbit' ? 'terbit' : 'draf',
  image: r.image_media_id
    ? {
        mediaId: String(r.image_media_id),
        width: Number(r.image_width),
        height: Number(r.image_height),
        alt: String(r.image_alt ?? ''),
      }
    : null,
})
// Ukuran foto diambil dari `media` (satu sumber kebenaran), bukan disalin ke renungan.
const COLUMNS = `d.id, d.branch_id, d.title, d.publish_on::text AS publish_on, d.verse_ref, d.verse_quote,
                 d.verse_attribution, d.body, d.author, d.prayer, d.status,
                 d.image_media_id, m.width AS image_width, m.height AS image_height, d.image_alt`
const FROM = 'devotionals d LEFT JOIN media m ON m.id = d.image_media_id'

/** Untuk pengurus: renungan cabang itu + seluruh gereja, tanggal terbaru dulu (maks. 200). Pemanggil memeriksa izin. */
export async function listDevotionals(branchId: string): Promise<Devotional[]> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return mock
      .filter((d) => d.branchId === null || d.branchId === branchId)
      .sort((a, b) => b.publishOn.localeCompare(a.publishOn) || a.title.localeCompare(b.title))
      .slice(0, 200)
  }
  const r = await getPool().query(
    `SELECT ${COLUMNS} FROM ${FROM} WHERE d.branch_id IS NULL OR d.branch_id = $1
      ORDER BY d.publish_on DESC, d.title, d.id LIMIT 200`,
    [branchId],
  )
  return r.rows.map(toDevotional)
}

export async function getDevotional(id: string): Promise<Devotional | null> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const d = mock.find((x) => x.id === id)
    return d ? { ...d } : null
  }
  const r = await getPool().query(`SELECT ${COLUMNS} FROM ${FROM} WHERE d.id = $1`, [id])
  return r.rows[0] ? toDevotional(r.rows[0]) : null
}

/** `branchId` null = seluruh gereja. Pemanggil wajib sudah memeriksa izin untuk cabang itu. */
export async function createDevotional(
  branchId: string | null,
  input: DevotionalInput,
  image: DevotionalImage | null = null,
): Promise<string> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const id = randomUUID()
    mock.push({ id, branchId, ...content(input), image })
    return id
  }
  const r = await getPool().query(
    `INSERT INTO devotionals (branch_id, title, publish_on, verse_ref, verse_quote, verse_attribution, body, author, prayer, status,
                              image_media_id, image_alt)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [
      branchId,
      input.title,
      input.publishOn,
      input.verseRef,
      input.verseQuote,
      input.verseAttribution,
      input.body,
      input.author,
      input.prayer,
      input.status,
      image?.mediaId ?? null,
      image?.alt ?? null,
    ],
  )
  return String(r.rows[0].id)
}

/**
 * Ubah isi (cakupan cabang tidak berubah). Foto: `undefined` = biarkan, `null` = hapus, objek = ganti.
 * Berkasnya sendiri tidak dihapus di sini (dibersihkan oleh kebersihan media, Fase 13).
 */
export async function updateDevotional(
  id: string,
  input: DevotionalInput,
  image?: DevotionalImage | null,
): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const d = mock.find((x) => x.id === id)
    if (!d) return false
    Object.assign(d, content(input))
    if (image !== undefined) d.image = image
    return true
  }
  const r = await getPool().query(
    `UPDATE devotionals SET title = $2, publish_on = $3, verse_ref = $4, verse_quote = $5,
            verse_attribution = $6, body = $7, author = $8, prayer = $9, status = $10,
            image_media_id = CASE WHEN $11::boolean THEN $12::uuid ELSE image_media_id END,
            image_alt = CASE WHEN $11::boolean THEN $13 ELSE image_alt END, updated_at = now()
      WHERE id = $1 RETURNING id`,
    [
      id,
      input.title,
      input.publishOn,
      input.verseRef,
      input.verseQuote,
      input.verseAttribution,
      input.body,
      input.author,
      input.prayer,
      input.status,
      image !== undefined,
      image?.mediaId ?? null,
      image?.alt ?? null,
    ],
  )
  return r.rows.length > 0
}

export async function deleteDevotional(id: string): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const i = mock.findIndex((x) => x.id === id)
    if (i < 0) return false
    mock.splice(i, 1)
    return true
  }
  const r = await getPool().query('DELETE FROM devotionals WHERE id = $1 RETURNING id', [id])
  return r.rows.length > 0
}

/** Renungan yang sudah tayang untuk publik (terbit dan tanggal tayang ≤ `today`), terbaru dulu. */
export async function listPublishedDevotionals(
  branchId: string | null,
  today: string,
  limit = 30,
): Promise<Devotional[]> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return mock
      .filter(
        (d) =>
          d.status === 'terbit' &&
          d.publishOn <= today &&
          (d.branchId === null || d.branchId === branchId),
      )
      .sort((a, b) => b.publishOn.localeCompare(a.publishOn) || a.title.localeCompare(b.title))
      .slice(0, limit)
  }
  const r = await getPool().query(
    `SELECT ${COLUMNS} FROM ${FROM}
      WHERE d.status = 'terbit' AND d.publish_on <= $2 AND (d.branch_id IS NULL OR d.branch_id = $1)
      ORDER BY d.publish_on DESC, d.title, d.id LIMIT $3`,
    [branchId, today, limit],
  )
  return r.rows.map(toDevotional)
}

/** Satu renungan untuk publik; `null` bila draf, belum tayang, atau milik cabang lain. */
export async function getPublishedDevotional(
  id: string,
  branchId: string | null,
  today: string,
): Promise<Devotional | null> {
  const d = await getDevotional(id)
  if (!d || d.status !== 'terbit' || d.publishOn > today) return null
  if (d.branchId !== null && d.branchId !== branchId) return null
  return d
}
