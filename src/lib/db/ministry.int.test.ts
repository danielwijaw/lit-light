import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { memberFromForm } from '@/lib/members/schema'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const [PUSAT, TIMUR] = [DEMO_BRANCHES[0].id, DEMO_BRANCHES[1].id]
let m1 = ''
let m2 = ''
const DATE = '2026-12-20'

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  for (const t of ['ministry_roles', 'churches']) await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  const members = await import('@/lib/data/members')
  const make = async (fullName: string) => {
    const fd = new FormData()
    fd.set('fullName', fullName)
    const r = memberFromForm(fd)
    if (!r.success) throw new Error('tidak sah')
    const c = await members.createMember(PUSAT, r.data)
    if (!c.ok) throw new Error('gagal')
    return c.id
  }
  ;[m1, m2] = [await make('Budi Uji'), await make('Ani Uji')]
})

describe('penatalayanan di Postgres sungguhan', () => {
  it('peran: unik per cabang tanpa beda huruf, daftar urut nama, hapus berantai', async () => {
    const d = await import('@/lib/data/ministry')
    expect(await d.createRole(PUSAT, { name: 'Singer', headcount: 2 })).toBe('ok')
    expect(await d.createRole(PUSAT, { name: 'SINGER', headcount: 1 })).toBe('exists')
    expect(await d.createRole(TIMUR, { name: 'Singer', headcount: 1 })).toBe('ok')
    await d.createRole(PUSAT, { name: 'Kolektan', headcount: 1 })
    const roles = await d.listRoles(PUSAT)
    expect(roles.map((r) => [r.name, r.headcount])).toEqual([
      ['Kolektan', 1],
      ['Singer', 2],
    ])
    const singer = roles[1]
    await d.addToPool(PUSAT, singer.id, m1)
    await d.assign(PUSAT, singer.id, m1, DATE)
    expect(await d.deleteRole(TIMUR, singer.id)).toBe(false)
    expect(await d.deleteRole(PUSAT, singer.id)).toBe(true)
    expect(await d.listAssignments(PUSAT, DATE)).toEqual([])
    expect((await d.listPool(PUSAT))[singer.id]).toBeUndefined()
  })
  it('tim & jadwal: anggota tim saja, tidak dobel, tidak melebihi jumlah; keluar tim buang jadwal mendatang', async () => {
    const d = await import('@/lib/data/ministry')
    await d.createRole(PUSAT, { name: 'Kolektan', headcount: 1 })
    const [r] = await d.listRoles(PUSAT)
    expect(await d.assign(PUSAT, r.id, m1, DATE)).toBe('not_in_pool')
    expect(await d.addToPool(TIMUR, r.id, m1)).toBe('not_found')
    expect(await d.addToPool(PUSAT, r.id, m1)).toBe('ok')
    expect(await d.addToPool(PUSAT, r.id, m1)).toBe('already')
    await d.addToPool(PUSAT, r.id, m2)
    expect((await d.listPool(PUSAT))[r.id].sort()).toEqual([m1, m2].sort())
    expect(await d.assign(PUSAT, r.id, m1, DATE)).toBe('ok')
    expect(await d.assign(PUSAT, r.id, m1, DATE)).toBe('already')
    expect(await d.assign(PUSAT, r.id, m2, DATE)).toBe('full')
    await d.assign(PUSAT, r.id, m1, '2026-12-13')
    const [a] = await d.listAssignments(PUSAT, DATE)
    expect(a).toMatchObject({ roleId: r.id, memberId: m1, status: 'pending', serviceDate: DATE })
    expect(await d.removeFromPool(PUSAT, r.id, m1, '2026-12-20')).toBe(true)
    expect(await d.listAssignments(PUSAT, DATE)).toEqual([])
    expect(await d.listAssignments(PUSAT, '2026-12-13')).toHaveLength(1)
    expect(await d.removeFromPool(PUSAT, r.id, m1, '2026-12-20')).toBe(false)
    expect(await d.removeFromPool(TIMUR, r.id, m2, '2026-12-20')).toBe(false)
  })
  it('anggota dihapus → jadwal & tim ikut hilang; status di luar daftar ditolak DB', async () => {
    const d = await import('@/lib/data/ministry')
    await d.createRole(PUSAT, { name: 'Singer', headcount: 2 })
    const [r] = await d.listRoles(PUSAT)
    await d.addToPool(PUSAT, r.id, m1)
    await d.assign(PUSAT, r.id, m1, DATE)
    await expect(
      db.pool.query(`UPDATE ministry_assignments SET status = 'hadir'`),
    ).rejects.toThrow()
    await db.pool.query('DELETE FROM members WHERE id = $1', [m1])
    expect(await d.listAssignments(PUSAT, DATE)).toEqual([])
    expect((await d.listPool(PUSAT))[r.id] ?? []).toEqual([])
  })
})
