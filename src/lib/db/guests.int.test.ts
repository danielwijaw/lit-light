import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import type { GuestInput } from '@/lib/guests/schema'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db
const PUSAT = DEMO_BRANCHES[0].id
const TIMUR = DEMO_BRANCHES[1].id
const NOW = new Date('2026-12-20T03:00:00Z')
const input = (nickname = 'Budi', wa = '628123456789'): GuestInput => ({
  nickname,
  wa,
  companions: 'istri',
  interests: ['komsel', 'didoakan'],
  consent: true,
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

describe('kartu tamu di Postgres sungguhan', () => {
  it('simpan → antrean → status → hapus otomatis', async () => {
    const g = await import('@/lib/data/guests')
    expect(await g.createGuest(PUSAT, input(), NOW)).toBe('ok')
    await g.createGuest(PUSAT, input('Tanpa WA', ''), NOW)
    await g.createGuest(TIMUR, input('Cabang lain'), NOW)

    const rows = await g.listGuests(PUSAT)
    expect(rows.map((r) => r.nickname).sort()).toEqual(['Budi', 'Tanpa WA'])
    const budi = rows.find((r) => r.nickname === 'Budi')!
    expect(budi).toMatchObject({
      wa: '628123456789',
      interests: ['komsel', 'didoakan'],
      status: 'baru',
    })
    expect(rows.find((r) => r.nickname === 'Tanpa WA')?.wa).toBe('')

    expect(await g.setGuestStatus(TIMUR, budi.id, 'selesai')).toBe(false)
    expect(await g.setGuestStatus(PUSAT, budi.id, 'dihubungi', NOW)).toBe(true)
    await g.setGuestStatus(PUSAT, budi.id, 'selesai', new Date('2026-12-30T00:00:00Z'))
    const updated = (await g.listGuests(PUSAT)).find((r) => r.id === budi.id)
    expect(updated?.status).toBe('selesai')
    expect(updated?.contactedAt).toBe(NOW.toISOString())

    expect(await g.purgeExpiredGuests(new Date('2027-12-19T00:00:00Z'))).toBe(0)
    expect(await g.purgeExpiredGuests(new Date('2027-12-21T00:00:00Z'))).toBe(3)
    expect(await g.listGuests(PUSAT)).toEqual([])
  })

  it('membatasi laju per cabang', async () => {
    const g = await import('@/lib/data/guests')
    for (let i = 0; i < 10; i++) await g.createGuest(PUSAT, input(`T${i}`), NOW)
    expect(await g.createGuest(PUSAT, input('Banjir'), NOW)).toBe('throttled')
    expect(await g.createGuest(TIMUR, input(), NOW)).toBe('ok')
  })

  it('basis data menolak status di luar daftar', async () => {
    await expect(
      db.pool.query(
        `INSERT INTO guests (branch_id, nickname, consent_at, status, purge_after) VALUES ($1, 'x', now(), 'aneh', now())`,
        [PUSAT],
      ),
    ).rejects.toThrow()
  })

  it('isian halaman sambutan dari database menimpa bawaan', async () => {
    await db.pool.query(
      `INSERT INTO church_welcome (church_id, content) SELECT id, '{"dress":"Batik"}'::jsonb FROM churches`,
    )
    const { getWelcome } = await import('@/lib/data/welcome')
    expect((await getWelcome()).dress).toBe('Batik')
  })

  it('saveWelcome: tulis pertama, timpa berikutnya, foto ikut; tanpa gereja tidak menulis apa pun', async () => {
    const { getWelcome, saveWelcome } = await import('@/lib/data/welcome')
    const { DEFAULT_WELCOME } = await import('@/lib/guests/welcome')
    const photo = {
      mediaId: '11111111-1111-4111-8111-111111111111',
      width: 800,
      height: 600,
      alt: 'Penyambut',
    }
    await saveWelcome({ ...DEFAULT_WELCOME, dress: 'Batik', photo })
    expect(await getWelcome()).toMatchObject({ dress: 'Batik', photo })
    await saveWelcome({ ...DEFAULT_WELCOME, dress: 'Bebas', photo: null })
    expect(await getWelcome()).toMatchObject({ dress: 'Bebas', photo: null })
    expect((await db.pool.query('SELECT 1 FROM church_welcome')).rows.length).toBe(1)
    await db.pool.query('DELETE FROM churches')
    await saveWelcome({ ...DEFAULT_WELCOME, dress: 'X' })
    expect((await db.pool.query('SELECT 1 FROM church_welcome')).rows.length).toBe(0)
  })
})
