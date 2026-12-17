import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import type { EventInput } from '@/lib/calendar/events'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db
const PUSAT = DEMO_BRANCHES[0].id
const TIMUR = DEMO_BRANCHES[1].id
const input = (o: Partial<EventInput> = {}): EventInput => ({
  title: 'Natal',
  description: 'Ibadah, dengan "kutipan"',
  location: 'Aula',
  startsOn: '2026-12-24',
  startTime: '18:00',
  endTime: '19:30',
  repeat: 'none',
  repeatUntil: null,
  scope: 'branch',
  ...o,
})

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  await db.pool.query('DELETE FROM churches')
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('acara kalender di Postgres sungguhan', () => {
  it('simpan, baca (format tanggal/jam), filter cabang, hapus', async () => {
    const e = await import('@/lib/data/events')
    const a = await e.createEvent(PUSAT, input())
    const b = await e.createEvent(
      null,
      input({
        title: 'Seluruh gereja',
        endTime: null,
        repeat: 'weekly',
        repeatUntil: '2027-01-31',
      }),
    )
    await e.createEvent(TIMUR, input({ title: 'Timur' }))

    const pusat = await e.listEvents(PUSAT)
    expect(pusat.map((x) => x.title).sort()).toEqual(['Natal', 'Seluruh gereja'])
    expect(pusat.find((x) => x.id === a)).toMatchObject({
      startsOn: '2026-12-24',
      startTime: '18:00',
      endTime: '19:30',
      repeat: 'none',
      repeatUntil: null,
      branchId: PUSAT,
    })
    expect(pusat.find((x) => x.id === b)).toMatchObject({
      endTime: null,
      repeat: 'weekly',
      repeatUntil: '2027-01-31',
      branchId: null,
    })

    expect(await e.getEventBranch(a)).toBe(PUSAT)
    expect(await e.getEventBranch(b)).toBeNull()
    expect(await e.getEventBranch('00000000-0000-4000-8000-000000000999')).toBeUndefined()
    expect(await e.deleteEvent(a)).toBe(true)
    expect(await e.deleteEvent(a)).toBe(false)
  })
  it('basis data menolak jam selesai sebelum mulai dan batas ulang tanpa mingguan', async () => {
    const ins = (end: string | null, repeat: string, until: string | null) =>
      db.pool.query(
        `INSERT INTO events (title, starts_on, start_time, end_time, repeat, repeat_until) VALUES ('x', '2026-12-24', '18:00', $1, $2, $3)`,
        [end, repeat, until],
      )
    await expect(ins('17:00', 'none', null)).rejects.toThrow()
    await expect(ins(null, 'none', '2027-01-01')).rejects.toThrow()
    await expect(ins(null, 'weekly', '2026-01-01')).rejects.toThrow()
  })
})
