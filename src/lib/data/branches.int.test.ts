import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { seedDemo } from '@/lib/db/seed'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))
vi.unmock('@/lib/data/branches')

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

describe('cabang di Postgres sungguhan', () => {
  it('kolom lokasi bawaan kosong; tambah dan ubah tersimpan; cabang lain = tanpa yang tertua', async () => {
    const m = await import('./branches')
    const before = await m.listBranchDetails()
    expect(before[0]).toMatchObject({ address: '', mapsUrl: '' })
    const id = await m.createBranch({
      name: 'Cabang Barat',
      address: 'Jl. Barat 3',
      mapsUrl: 'https://maps.app.goo.gl/abc',
    })
    expect(
      await m.updateBranch(id, { name: 'Cabang Barat Baru', address: 'Jl. B', mapsUrl: '' }),
    ).toBe(true)
    const after = await m.listBranchDetails()
    expect(after.at(-1)).toEqual({ id, name: 'Cabang Barat Baru', address: 'Jl. B', mapsUrl: '' })
    expect((await m.listOtherBranches()).map((b) => b.id)).not.toContain(before[0].id)
    expect(await m.updateBranch('00000000-0000-4000-8000-00000000ffff', before[0])).toBe(false)
  })
})
