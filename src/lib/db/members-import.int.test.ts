import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseMemberCsv } from '@/lib/members/import'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db
const PUSAT = DEMO_BRANCHES[0].id
const TIMUR = DEMO_BRANCHES[1].id

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())

beforeEach(async () => {
  for (const t of ['member_branches', 'members', 'households', 'churches'])
    await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

const csv = `nama_lengkap,tanggal_lahir,wa,rumah_tangga,alamat,baptis
Ayah Impor,17/08/1980,0812-1111-2222,Keluarga Impor,Jl. Impor 1,2000-01-30
Ibu Impor,1982,,keluarga impor,,
"Anak, Impor",2015-03,,Keluarga Impor,,
Ayah Impor,17/08/1980,,,,`

describe('impor jemaat di Postgres sungguhan', () => {
  it('dry run tidak menyimpan; impor menyimpan, berbagi rumah tangga, melewati duplikat, dan terpisah per cabang', async () => {
    const { importMembers } = await import('@/lib/data/members-import')
    const members = await import('@/lib/data/members')
    const { rows } = parseMemberCsv(csv)

    expect(await importMembers(PUSAT, rows, true)).toEqual({
      total: 4,
      created: 3,
      duplicates: [{ line: 5 }],
      errors: [],
    })
    expect(await members.listAllMembers(PUSAT)).toEqual([])

    expect(await importMembers(PUSAT, rows, false)).toMatchObject({
      created: 3,
      duplicates: [{ line: 5 }],
    })
    const all = await members.listAllMembers(PUSAT)
    expect(all.map((m) => m.fullName)).toEqual(['Anak, Impor', 'Ayah Impor', 'Ibu Impor'])
    const ayah = all.find((m) => m.fullName === 'Ayah Impor')!
    expect(ayah).toMatchObject({
      birthDay: 17,
      birthMonth: 8,
      birthYear: 1980,
      wa: '6281211112222',
      baptizedOn: '2000-01-30',
      household: { name: 'Keluarga Impor', address: 'Jl. Impor 1' },
    })
    expect(new Set(all.map((m) => m.household?.id)).size).toBe(1)
    expect((await db.pool.query('SELECT count(*)::int AS n FROM households')).rows[0].n).toBe(1)

    // impor ulang: semuanya duplikat; cabang lain tidak terpengaruh dan tetap bisa mengimpor orang yang sama
    expect(await importMembers(PUSAT, rows, false)).toMatchObject({ created: 0 })
    expect(await members.listAllMembers(TIMUR)).toEqual([])
    expect(await importMembers(TIMUR, rows, false)).toMatchObject({ created: 3 })
    expect(await members.listAllMembers(TIMUR)).toHaveLength(3)
  })
})
