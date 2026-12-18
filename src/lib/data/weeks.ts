import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { DEMO_BRANCHES, DEMO_WEEK } from '@/lib/mock/fixtures'
import { weekContentSchema, weekStart, type WeekContent } from '@/lib/weeks/content'

export type WeekRecord = {
  startsOn: string
  draft: WeekContent
  published: WeekContent | null
  publishedAt: string | null
}

// Mode mock: di memori, diisi satu minggu terbit untuk minggu berjalan (data fiktif).
const mock = new Map<string, WeekRecord>()
let mockSeeded = false
const key = (branchId: string, startsOn: string) => `${branchId}|${startsOn}`

function ensureMockSeed() {
  if (mockSeeded) return
  mockSeeded = true
  const startsOn = weekStart(new Date())
  const content = weekContentSchema.parse(DEMO_WEEK)
  mock.set(key(DEMO_BRANCHES[0].id, startsOn), {
    startsOn,
    draft: content,
    published: content,
    publishedAt: new Date().toISOString(),
  })
}

/** Hanya untuk tes. */
export function resetMockWeeks() {
  mock.clear()
  mockSeeded = false
}

/** Cabang utama = cabang tertua; beranda gereja (`/`) menampilkan minggunya (spec §4.1). */
export async function getPrimaryBranchId(): Promise<string | null> {
  if (getEnv().USE_MOCK_DATA) return DEMO_BRANCHES[0].id
  const r = await getPool().query('SELECT id FROM branches ORDER BY created_at, id LIMIT 1')
  return r.rows[0] ? String(r.rows[0].id) : null
}

/** Snapshot terbit untuk publik; `null` bila minggu itu belum diterbitkan. */
export async function getPublishedWeek(branchId: string, startsOn: string) {
  const record = await getWeekRecord(branchId, startsOn)
  if (!record?.published || !record.publishedAt) return null
  return { content: record.published, publishedAt: record.publishedAt }
}

/** Draf + status terbit, untuk pengurus. Pemanggil wajib sudah memeriksa izin. */
export async function getWeekRecord(
  branchId: string,
  startsOn: string,
): Promise<WeekRecord | null> {
  if (getEnv().USE_MOCK_DATA) {
    ensureMockSeed()
    return mock.get(key(branchId, startsOn)) ?? null
  }
  const r = await getPool().query(
    'SELECT starts_on::text AS starts_on, draft, published, published_at FROM weeks WHERE branch_id = $1 AND starts_on = $2',
    [branchId, startsOn],
  )
  const row = r.rows[0]
  if (!row) return null
  return {
    startsOn: String(row.starts_on),
    // data lama/rusak tidak boleh sampai ke halaman: divalidasi lagi saat dibaca
    draft: weekContentSchema.parse(row.draft),
    published: row.published ? weekContentSchema.parse(row.published) : null,
    publishedAt: row.published_at
      ? new Date(row.published_at as string | Date).toISOString()
      : null,
  }
}

export async function saveWeekDraft(branchId: string, startsOn: string, draft: WeekContent) {
  if (getEnv().USE_MOCK_DATA) {
    ensureMockSeed()
    const old = mock.get(key(branchId, startsOn))
    mock.set(key(branchId, startsOn), {
      startsOn,
      draft,
      published: old?.published ?? null,
      publishedAt: old?.publishedAt ?? null,
    })
    return
  }
  await getPool().query(
    `INSERT INTO weeks (branch_id, starts_on, draft) VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (branch_id, starts_on) DO UPDATE SET draft = EXCLUDED.draft, updated_at = now()`,
    [branchId, startsOn, JSON.stringify(draft)],
  )
}

/** Salin draf menjadi snapshot publik. `false` bila belum ada draf. */
export async function publishWeek(branchId: string, startsOn: string): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureMockSeed()
    const old = mock.get(key(branchId, startsOn))
    if (!old) return false
    mock.set(key(branchId, startsOn), {
      ...old,
      published: old.draft,
      publishedAt: new Date().toISOString(),
    })
    return true
  }
  const r = await getPool().query(
    `UPDATE weeks SET published = draft, published_at = now()
      WHERE branch_id = $1 AND starts_on = $2 RETURNING id`,
    [branchId, startsOn],
  )
  return r.rows.length > 0
}

export type PublishedWeekItem = { startsOn: string; publishedAt: string; liturgicalName: string }

/** Minggu yang sudah terbit, terbaru dulu (arsip warta). Hanya isi yang memang publik. */
export async function listPublishedWeeks(
  branchId: string,
  limit = 20,
): Promise<PublishedWeekItem[]> {
  if (getEnv().USE_MOCK_DATA) {
    ensureMockSeed()
    return [...mock.entries()]
      .filter(([k, w]) => k.startsWith(`${branchId}|`) && w.published && w.publishedAt)
      .map(([, w]) => ({
        startsOn: w.startsOn,
        publishedAt: w.publishedAt as string,
        liturgicalName: w.published!.liturgicalName,
      }))
      .sort((a, b) => b.startsOn.localeCompare(a.startsOn))
      .slice(0, limit)
  }
  const r = await getPool().query(
    `SELECT starts_on::text AS starts_on, published_at, published->>'liturgicalName' AS liturgical_name
       FROM weeks WHERE branch_id = $1 AND published IS NOT NULL
      ORDER BY starts_on DESC LIMIT $2`,
    [branchId, limit],
  )
  return r.rows.map((x) => ({
    startsOn: String(x.starts_on),
    publishedAt: new Date(x.published_at as string | Date).toISOString(),
    liturgicalName: x.liturgical_name ? String(x.liturgical_name) : '',
  }))
}

/**
 * Kapan tiap lagu terakhir dinyanyikan pada minggu terbit sebelum `before` (12 bulan terakhir), untuk catatan
 * "Pernah dinyanyikan" di wizard. Kunci = judul huruf kecil.
 */
export async function lastSungSongs(
  branchId: string,
  before: string,
): Promise<Map<string, string>> {
  const since = new Date(`${before}T00:00:00Z`)
  since.setUTCFullYear(since.getUTCFullYear() - 1)
  const from = since.toISOString().slice(0, 10)
  let weeks: { startsOn: string; content: WeekContent }[]
  if (getEnv().USE_MOCK_DATA) {
    ensureMockSeed()
    weeks = [...mock.entries()]
      .filter(([k, w]) => k.startsWith(`${branchId}|`) && w.published)
      .map(([, w]) => ({ startsOn: w.startsOn, content: w.published as WeekContent }))
  } else {
    const r = await getPool().query(
      `SELECT starts_on::text AS starts_on, published FROM weeks
        WHERE branch_id = $1 AND published IS NOT NULL AND starts_on >= $2 AND starts_on < $3`,
      [branchId, from, before],
    )
    weeks = r.rows.map((x) => ({
      startsOn: String(x.starts_on),
      content: weekContentSchema.parse(x.published),
    }))
  }
  const last = new Map<string, string>()
  for (const w of weeks) {
    if (w.startsOn >= before || w.startsOn < from) continue
    for (const svc of w.content.services)
      for (const song of svc.songs) {
        const k = song.trim().toLowerCase()
        if ((last.get(k) ?? '') < w.startsOn) last.set(k, w.startsOn)
      }
  }
  return last
}
