import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { seedDemo } from '@/lib/db/seed'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { MEDIA_FK_REFS, MEDIA_JSON_REFS, NON_MEDIA_JSON } from './references'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
  await seedDemo(db.pool, { withAdmin: false })
})
afterAll(() => db.close())
beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

const DAY = 24 * 60 * 60 * 1000
const NOW = new Date('2026-12-20T05:00:00Z')
const OLD = '2026-12-01T00:00:00Z'
let n = 0
async function addMedia(createdAt = OLD): Promise<string> {
  const r = await db.pool.query(
    `INSERT INTO media (key, mime, width, height, bytes, created_at)
     VALUES ($1, 'image/webp', 10, 10, 2048, $2) RETURNING id`,
    [`k${++n}`, createdAt],
  )
  return String(r.rows[0]!.id)
}
const markedAt = async (id: string) =>
  (await db.pool.query('SELECT marked_at FROM media WHERE id = $1', [id])).rows[0]?.marked_at ??
  null

describe('daftar acuan media vs skema (penjaga slot baru)', () => {
  it('setiap FK ke media dan setiap kolom jsonb sudah diputuskan di references.ts', async () => {
    const fks = await db.pool.query(
      `SELECT c.conrelid::regclass::text AS tbl, a.attname AS col
         FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
        WHERE c.contype = 'f' AND c.confrelid = 'media'::regclass`,
    )
    const fkFound = fks.rows.map((r) => `${r.tbl}.${r.col}`).sort()
    expect(fkFound).toEqual(MEDIA_FK_REFS.map((r) => `${r.table}.${r.column}`).sort())

    const js = await db.pool.query(
      `SELECT table_name AS tbl, column_name AS col FROM information_schema.columns
        WHERE table_schema = 'public' AND data_type = 'jsonb'`,
    )
    const jsonFound = js.rows.map((r) => `${r.tbl}.${r.col}`).sort()
    const decided = [
      ...MEDIA_JSON_REFS.map((r) => `${r.table}.${r.column}`),
      ...NON_MEDIA_JSON,
    ].sort()
    expect(jsonFound).toEqual(decided)
  })
})

describe('kebersihan media di Postgres sungguhan', () => {
  it('yang dirujuk di tiap slot tidak pernah ditandai; yatim lama ditandai, yang baru tidak', async () => {
    const m = await import('@/lib/data/media')
    const branch = DEMO_BRANCHES[0].id
    const church = String((await db.pool.query('SELECT id FROM churches LIMIT 1')).rows[0]!.id)
    const ids = {
      logo: await addMedia(),
      devo: await addMedia(),
      weekDraft: await addMedia(),
      weekPub: await addMedia(),
      pageDraft: await addMedia(),
      pagePub: await addMedia(),
      welcome: await addMedia(),
      summary: await addMedia(),
    }
    const orphan = await addMedia()
    const fresh = await addMedia(new Date(NOW.getTime() - DAY).toISOString())

    await db.pool.query('UPDATE churches SET logo_media_id = $1', [ids.logo])
    await db.pool.query(
      `INSERT INTO devotionals (branch_id, title, publish_on, image_media_id) VALUES ($1, 't', '2026-12-20', $2)`,
      [branch, ids.devo],
    )
    await db.pool.query(
      `UPDATE weeks SET draft = jsonb_build_object('foto', jsonb_build_object('mediaId', $1::text)),
                        published = jsonb_build_object('foto', jsonb_build_object('mediaId', $2::text))
        WHERE id = (SELECT id FROM weeks LIMIT 1)`,
      [ids.weekDraft, ids.weekPub],
    )
    await db.pool.query(
      `INSERT INTO pages (slug, title, template, draft, published, published_at)
       VALUES ('p', 'P', 'kosong', jsonb_build_object('b', $1::text), jsonb_build_object('b', $2::text), now())`,
      [ids.pageDraft, ids.pagePub],
    )
    await db.pool.query(
      `INSERT INTO church_welcome (church_id, content) VALUES ($1, jsonb_build_object('photo', jsonb_build_object('mediaId', $2::text)))`,
      [church, ids.welcome],
    )
    await db.pool.query(
      `INSERT INTO finance_public_summaries (branch_id, period, totals, photo)
       VALUES ($1, '2026-11', '{}', jsonb_build_object('mediaId', $2::text))`,
      [branch, ids.summary],
    )

    expect(await m.markOrphanMedia(NOW, 3 * DAY)).toBe(1)
    expect(await markedAt(orphan)).not.toBeNull()
    expect(await markedAt(fresh)).toBeNull()
    for (const id of Object.values(ids)) expect(await markedAt(id)).toBeNull()
    expect(await m.markOrphanMedia(NOW, 3 * DAY)).toBe(0)
  })

  it('tenggang, pemulihan, penghapusan, daftar unduhan', async () => {
    const m = await import('@/lib/data/media')
    const a = await addMedia()
    const b = await addMedia()
    await m.markOrphanMedia(NOW, 3 * DAY)
    const marked = await m.listMarkedMedia()
    expect(marked.map((x) => x.id)).toEqual(expect.arrayContaining([a, b]))
    expect(marked.find((x) => x.id === a)).toMatchObject({ key: expect.any(String), bytes: 2048 })
    expect((await m.getMarkedMedia(a))?.id).toBe(a)
    expect(await m.getMarkedMedia('00000000-0000-4000-8000-000000000000')).toBeNull()

    // belum lewat tenggang
    expect(await m.listExpiredMedia(new Date(NOW.getTime() + DAY), 3 * DAY)).toEqual([])
    // dipakai lagi → dipulihkan dan tak ikut kedaluwarsa
    await db.pool.query(
      `INSERT INTO devotionals (branch_id, title, publish_on, image_media_id) VALUES ($1, 'u', '2026-12-21', $2)`,
      [DEMO_BRANCHES[0].id, a],
    )
    expect(await m.restoreReferencedMedia()).toBe(1)
    expect(await markedAt(a)).toBeNull()

    const later = new Date(NOW.getTime() + 3 * DAY)
    const expired = await m.listExpiredMedia(later, 3 * DAY)
    expect(expired.map((x) => x.id)).toContain(b)
    expect(expired.map((x) => x.id)).not.toContain(a)

    await m.deleteMediaRow(a) // tak ditandai → tak terhapus
    expect(await m.getMedia(a)).not.toBeNull()
    await m.deleteMediaRow(b)
    expect(await m.getMedia(b)).toBeNull()
  })

  it('gerbang tugas berkala: sekali per jangka, atomik', async () => {
    const { claimJobRun } = await import('@/lib/data/job-runs')
    const every = 3 * DAY
    expect(await claimJobRun('uji', NOW, every)).toBe(true)
    expect(await claimJobRun('uji', new Date(NOW.getTime() + DAY), every)).toBe(false)
    expect(await claimJobRun('uji', new Date(NOW.getTime() + every), every)).toBe(true)
    expect(await claimJobRun('lain', NOW, every)).toBe(true)
  })
})
