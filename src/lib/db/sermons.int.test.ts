import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const [PUSAT, TIMUR] = [DEMO_BRANCHES[0].id, DEMO_BRANCHES[1].id]
const input = (o = {}) => ({
  title: 'Khotbah',
  preachedOn: '2026-12-13',
  preacher: 'Pdt. A',
  verseRef: 'Yoh 1:5',
  videoUrl: 'https://youtu.be/abc',
  summary: 'Ringkasan',
  status: 'terbit' as 'draf' | 'terbit',
  ...o,
})

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  for (const t of ['sermons', 'churches']) await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('khotbah di Postgres sungguhan', () => {
  it('buat/ubah/hapus dan baca kembali apa adanya', async () => {
    const d = await import('@/lib/data/sermons')
    const id = await d.createSermon(PUSAT, input())
    expect(await d.getSermon(id)).toMatchObject({
      title: 'Khotbah',
      preachedOn: '2026-12-13',
      videoUrl: 'https://youtu.be/abc',
      branchId: PUSAT,
    })
    expect(await d.updateSermon(id, input({ title: 'Ubah', status: 'draf' }))).toBe(true)
    expect(await d.getSermon(id)).toMatchObject({ title: 'Ubah', status: 'draf' })
    expect((await d.listSermons(PUSAT)).map((s) => s.id)).toEqual([id])
    expect(await d.deleteSermon(id)).toBe(true)
    expect(await d.getSermon(id)).toBeNull()
    expect(await d.updateSermon(id, input())).toBe(false)
    expect(await d.deleteSermon(id)).toBe(false)
  })
  it('publik: terbit + cabang sendiri, terbaru dulu; DB menolak tautan bukan https', async () => {
    const d = await import('@/lib/data/sermons')
    const baru = await d.createSermon(PUSAT, input({ preachedOn: '2026-12-13' }))
    const lama = await d.createSermon(PUSAT, input({ preachedOn: '2026-12-06' }))
    await d.createSermon(PUSAT, input({ status: 'draf' }))
    await d.createSermon(TIMUR, input())
    expect((await d.listPublishedSermons(PUSAT)).map((s) => s.id)).toEqual([baru, lama])
    expect((await d.listSermons(PUSAT)).length).toBe(3)
    await expect(d.createSermon(PUSAT, input({ videoUrl: 'http://x.id/v' }))).rejects.toThrow()
    await expect(
      d.createSermon(PUSAT, input({ videoUrl: 'javascript:alert(1)' })),
    ).rejects.toThrow()
    expect(await d.createSermon(PUSAT, input({ videoUrl: '' }))).toBeTruthy()
  })
})
