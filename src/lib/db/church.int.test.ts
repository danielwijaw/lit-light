import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_CHURCH } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db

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

describe('profil gereja dari Postgres sungguhan', () => {
  it('tanpa data → null', async () => {
    const { getChurchProfile } = await import('@/lib/data/church')
    expect(await getChurchProfile()).toBeNull()
  })

  it('hasil seed terbaca berurutan dengan jam berformat HH:MM', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    const { getChurchProfile } = await import('@/lib/data/church')
    const profile = await getChurchProfile()
    expect(profile?.name).toBe(DEMO_CHURCH.name)
    expect(profile?.serviceTimes).toEqual(DEMO_CHURCH.serviceTimes)
    expect(profile).toMatchObject({
      city: DEMO_CHURCH.city,
      officeWa: DEMO_CHURCH.officeWa,
      theme: 'laut',
      textScale: 'besar',
      logoMediaId: null,
    })
  })

  it('simpan profil mengubah kolom; gereja baru bawaan Pelita; tema tak dikenal ditolak CHECK', async () => {
    await db.pool.query("INSERT INTO churches (id, name) VALUES (gen_random_uuid(), 'Baru')")
    const { getChurchProfile, saveChurchProfile } = await import('@/lib/data/church')
    expect((await getChurchProfile())?.theme).toBe('pelita')
    await saveChurchProfile({
      name: 'Baru 2',
      tagline: '',
      city: 'Bogor',
      address: 'Jl. A',
      officeHours: '',
      officeWa: '62812345678',
      greeterName: 'Sari',
      theme: 'senja',
      textScale: 'besar',
    })
    expect(await getChurchProfile()).toMatchObject({
      name: 'Baru 2',
      city: 'Bogor',
      theme: 'senja',
      textScale: 'besar',
    })
    await expect(db.pool.query("UPDATE churches SET theme = 'ungu'")).rejects.toThrow()
  })

  it('seed idempotent: dijalankan dua kali tidak menggandakan jadwal', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    await seedDemo(db.pool, { withAdmin: false })
    const count = await db.pool.query('SELECT count(*)::int AS n FROM service_times')
    expect(count.rows[0].n).toBe(DEMO_CHURCH.serviceTimes.length)
  })

  it('jadwal ibadah diganti atomik; kemajuan wizard hanya naik; gereja dari db:init mulai di 0', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    const m = await import('@/lib/data/church')
    expect((await m.getChurchProfile())?.setupStep).toBe(5)
    await m.saveServiceTimes([
      { dayOfWeek: 6, startTime: '17:00', label: 'Youth' },
      { dayOfWeek: 0, startTime: '08:00', label: 'Raya' },
    ])
    expect((await m.getChurchProfile())?.serviceTimes).toEqual([
      { dayOfWeek: 0, startTime: '08:00', label: 'Raya' },
      { dayOfWeek: 6, startTime: '17:00', label: 'Youth' },
    ])
    await db.pool.query('UPDATE churches SET setup_step = 1, text_scale = $1', ['sangat-besar'])
    await m.setSetupStep(3)
    await m.setSetupStep(2)
    const p = await m.getChurchProfile()
    expect(p).toMatchObject({ setupStep: 3, textScale: 'sangat-besar' })
    await expect(db.pool.query("UPDATE churches SET text_scale = 'raksasa'")).rejects.toThrow()
  })
})
