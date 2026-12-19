import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const [PUSAT, TIMUR] = [DEMO_BRANCHES[0].id, DEMO_BRANCHES[1].id]
const input = (o = {}) => ({
  title: 'Renungan',
  publishOn: '2026-12-10',
  verseRef: 'Mzm 23:1',
  verseQuote: 'Kutipan',
  verseAttribution: 'TB',
  body: 'Isi',
  author: 'Penulis',
  prayer: '',
  status: 'terbit' as const,
  scope: 'branch' as const,
  ...o,
})

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  for (const t of ['devotionals', 'churches']) await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('renungan di Postgres sungguhan', () => {
  it('buat/ubah/hapus dan baca kembali apa adanya', async () => {
    const d = await import('@/lib/data/devotionals')
    const id = await d.createDevotional(PUSAT, input())
    expect(await d.getDevotional(id)).toMatchObject({
      title: 'Renungan',
      publishOn: '2026-12-10',
      branchId: PUSAT,
      status: 'terbit',
    })
    expect(await d.updateDevotional(id, input({ title: 'Ubah', status: 'draf' }))).toBe(true)
    expect(await d.getDevotional(id)).toMatchObject({ title: 'Ubah', status: 'draf' })
    expect(await d.deleteDevotional(id)).toBe(true)
    expect(await d.getDevotional(id)).toBeNull()
    expect(await d.updateDevotional(id, input())).toBe(false)
    expect(await d.deleteDevotional(id)).toBe(false)
  })

  it('publik: terbit & sudah tayang, seluruh gereja + cabang sendiri; batas panjang dijaga DB', async () => {
    const d = await import('@/lib/data/devotionals')
    const semua = await d.createDevotional(null, input({ publishOn: '2026-12-01' }))
    const pusat = await d.createDevotional(PUSAT, input({ publishOn: '2026-12-05' }))
    const timur = await d.createDevotional(TIMUR, input({ publishOn: '2026-12-06' }))
    const draf = await d.createDevotional(PUSAT, input({ status: 'draf' }))
    const depan = await d.createDevotional(PUSAT, input({ publishOn: '2026-12-30' }))
    const ids = (await d.listPublishedDevotionals(PUSAT, '2026-12-17')).map((x) => x.id)
    expect(ids).toEqual([pusat, semua])
    for (const hidden of [timur, draf, depan]) expect(ids).not.toContain(hidden)
    expect(await d.getPublishedDevotional(timur, PUSAT, '2026-12-17')).toBeNull()
    expect(await d.getPublishedDevotional(depan, PUSAT, '2026-12-30')).not.toBeNull()
    expect((await d.listDevotionals(PUSAT)).map((x) => x.id)).not.toContain(timur)
    await expect(d.createDevotional(PUSAT, input({ title: 'x'.repeat(121) }))).rejects.toThrow()
  })

  it('foto: tersimpan dengan ukuran dari media; ubah/biarkan/hapus; media dihapus melepas rujukan; alt wajib', async () => {
    const d = await import('@/lib/data/devotionals')
    const m = await db.pool.query(
      `INSERT INTO media (key, mime, width, height, bytes) VALUES ('media/a.webp', 'image/webp', 800, 600, 10) RETURNING id`,
    )
    const mediaId = String(m.rows[0].id)
    const img = { mediaId, width: 800, height: 600, alt: 'Jemaat' }
    const id = await d.createDevotional(PUSAT, input(), img)
    expect((await d.getDevotional(id))!.image).toEqual(img)
    expect((await d.listDevotionals(PUSAT))[0]!.image).toEqual(img)
    expect((await d.listPublishedDevotionals(PUSAT, '2026-12-31'))[0]!.image).toEqual(img)

    expect(await d.updateDevotional(id, input({ title: 'Ubah' }))).toBe(true)
    expect((await d.getDevotional(id))!.image).toEqual(img) // dibiarkan
    expect(await d.updateDevotional(id, input(), { ...img, alt: 'Baru' })).toBe(true)
    expect((await d.getDevotional(id))!.image!.alt).toBe('Baru')
    expect(await d.updateDevotional(id, input(), null)).toBe(true)
    expect((await d.getDevotional(id))!.image).toBeNull()

    await d.updateDevotional(id, input(), img)
    await db.pool.query('DELETE FROM media WHERE id = $1', [mediaId])
    expect((await d.getDevotional(id))!.image).toBeNull() // rujukan lepas (ON DELETE SET NULL)

    await expect(
      db.pool.query(`UPDATE devotionals SET image_alt = '' WHERE id = $1`, [id]),
    ).rejects.toThrow()
  })
})
