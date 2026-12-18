import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { weekContentSchema, weekStart } from '@/lib/weeks/content'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db
const PUSAT = DEMO_BRANCHES[0].id
const draft = weekContentSchema.parse({
  services: [{ label: 'Raya', time: '09:30', theme: 'Tema', scriptureRef: '', preacher: '' }],
})

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())

beforeEach(async () => {
  await db.pool.query('DELETE FROM churches')
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('weeks di Postgres sungguhan', () => {
  it('tanpa cabang → null; setelah seed → cabang pusat', async () => {
    const { getPrimaryBranchId } = await import('@/lib/data/weeks')
    expect(await getPrimaryBranchId()).toBeNull()
    await seedDemo(db.pool, { withAdmin: false })
    expect(await getPrimaryBranchId()).toBe(PUSAT)
  })

  it('seed menerbitkan minggu berjalan', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    const { getPublishedWeek } = await import('@/lib/data/weeks')
    const w = await getPublishedWeek(PUSAT, weekStart(new Date()))
    expect(w?.content.services).toHaveLength(2)
    expect(w?.publishedAt).toMatch(/Z$/)
  })

  it('draf → terbit → sunting draf; snapshot publik tetap', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    const w = await import('@/lib/data/weeks')
    const start = '2031-01-06'
    expect(await w.getWeekRecord(PUSAT, start)).toBeNull()
    expect(await w.publishWeek(PUSAT, start)).toBe(false)

    await w.saveWeekDraft(PUSAT, start, draft)
    expect(await w.getPublishedWeek(PUSAT, start)).toBeNull()
    expect(await w.publishWeek(PUSAT, start)).toBe(true)
    expect((await w.getPublishedWeek(PUSAT, start))?.content.services[0].theme).toBe('Tema')

    await w.saveWeekDraft(PUSAT, start, { ...draft, liturgicalName: 'Baru' })
    const rec = await w.getWeekRecord(PUSAT, start)
    expect(rec?.draft.liturgicalName).toBe('Baru')
    expect(rec?.published?.liturgicalName).toBe('')
    expect(rec?.startsOn).toBe(start)
  })

  it('halaman manual warta: tersimpan di draf, ikut snapshot terbit, draf baru tidak mengubah yang terbit', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    const w = await import('@/lib/data/weeks')
    const start = '2031-02-03'
    const page = {
      title: 'Sapaan Gembala',
      body: 'Shalom',
      image: {
        mediaId: '11111111-1111-4111-8111-111111111111',
        width: 800,
        height: 600,
        alt: 'Jemaat',
      },
    }
    await w.saveWeekDraft(PUSAT, start, { ...draft, manualPages: [page] })
    expect((await w.getWeekRecord(PUSAT, start))?.draft.manualPages).toEqual([page])
    await w.publishWeek(PUSAT, start)
    await w.saveWeekDraft(PUSAT, start, { ...draft, manualPages: [] })
    expect((await w.getPublishedWeek(PUSAT, start))?.content.manualPages).toEqual([page])
    expect((await w.getWeekRecord(PUSAT, start))?.draft.manualPages).toEqual([])
  })

  it('daftar minggu terbit untuk arsip warta: terbaru dulu, draf tidak ikut', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    const w = await import('@/lib/data/weeks')
    await w.saveWeekDraft(PUSAT, '2031-01-06', { ...draft, liturgicalName: 'Lama' })
    await w.publishWeek(PUSAT, '2031-01-06')
    await w.saveWeekDraft(PUSAT, '2031-01-13', draft)
    const list = await w.listPublishedWeeks(PUSAT)
    expect(list.map((x) => x.startsOn)).toContain('2031-01-06')
    expect(list.map((x) => x.startsOn)).not.toContain('2031-01-13')
    const dates = list.map((x) => x.startsOn)
    expect(dates).toEqual([...dates].sort().reverse())
    expect(list.find((x) => x.startsOn === '2031-01-06')).toMatchObject({ liturgicalName: 'Lama' })
    expect((await w.listPublishedWeeks(PUSAT, 1)).length).toBe(1)
  })

  it('lagu terakhir dinyanyikan dari minggu terbit 12 bulan terakhir', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    const w = await import('@/lib/data/weeks')
    const song = (s: string[]) => ({ ...draft, services: [{ ...draft.services[0], songs: s }] })
    await w.saveWeekDraft(PUSAT, '2031-01-06', song(['Hosana']))
    await w.publishWeek(PUSAT, '2031-01-06')
    await w.saveWeekDraft(PUSAT, '2031-03-03', song(['hosana ']))
    await w.publishWeek(PUSAT, '2031-03-03')
    await w.saveWeekDraft(PUSAT, '2029-01-01', song(['Lama']))
    await w.publishWeek(PUSAT, '2029-01-01')
    const last = await w.lastSungSongs(PUSAT, '2031-03-10')
    expect(last.get('hosana')).toBe('2031-03-03')
    expect(last.has('lama')).toBe(false)
  })

  it('basis data menolak minggu yang bukan Senin', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    await expect(
      db.pool.query('INSERT INTO weeks (branch_id, starts_on, draft) VALUES ($1, $2, $3::jsonb)', [
        PUSAT,
        '2031-01-07',
        '{}',
      ]),
    ).rejects.toThrow()
  })
})
