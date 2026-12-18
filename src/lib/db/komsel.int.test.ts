import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES, DEMO_KOMSEL } from '@/lib/mock/fixtures'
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

const input = {
  name: 'Komsel Uji',
  dayOfWeek: 2,
  startTime: '07:30',
  area: 'Wilayah Uji',
  description: '',
  leaderNickname: '',
  status: 'aktif' as const,
}

describe('komsel di Postgres sungguhan', () => {
  it('seed idempotent; publik hanya yang tampil dengan nama cabang dan jam HH:MM', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    await seedDemo(db.pool, { withAdmin: false })
    const m = await import('@/lib/data/komsel')
    const all = await m.listActiveKomsel()
    expect(all).toHaveLength(DEMO_KOMSEL.length)
    expect(all[0]).toMatchObject({
      branchName: expect.any(String),
      startTime: expect.stringMatching(/^\d\d:\d\d$/),
    })
  })

  it('buat, ubah, sembunyikan, hapus; hapus cabang ikut menghapus komsel', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    const m = await import('@/lib/data/komsel')
    const branch = DEMO_BRANCHES[0].id
    const id = await m.createKomsel(branch, input)
    expect(await m.getKomsel(id)).toMatchObject({ name: 'Komsel Uji', startTime: '07:30' })
    expect(await m.updateKomsel(id, { ...input, status: 'disembunyikan' })).toBe(true)
    expect((await m.listActiveKomsel()).some((k) => k.id === id)).toBe(false)
    expect((await m.listKomselForBranch(branch)).some((k) => k.id === id)).toBe(true)
    expect(await m.deleteKomsel(id)).toBe(true)
    const id2 = await m.createKomsel(branch, input)
    await db.pool.query('DELETE FROM branches WHERE id = $1', [branch])
    expect(await m.getKomsel(id2)).toBeNull()
  })

  it('CHECK menolak hari dan status tidak valid', async () => {
    await seedDemo(db.pool, { withAdmin: false })
    const m = await import('@/lib/data/komsel')
    await expect(m.createKomsel(DEMO_BRANCHES[0].id, { ...input, dayOfWeek: 9 })).rejects.toThrow()
    await expect(
      m.createKomsel(DEMO_BRANCHES[0].id, { ...input, status: 'rahasia' as 'aktif' }),
    ).rejects.toThrow()
  })
})
