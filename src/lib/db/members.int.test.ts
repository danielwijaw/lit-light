import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { memberFromForm, type MemberInput } from '@/lib/members/schema'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db
const PUSAT = DEMO_BRANCHES[0].id
const TIMUR = DEMO_BRANCHES[1].id

const input = (over: Record<string, string> = {}): MemberInput => {
  const fd = new FormData()
  for (const [k, v] of Object.entries({ fullName: 'Budi Baru', ...over })) fd.set(k, v)
  const r = memberFromForm(fd)
  if (!r.success) throw new Error('masukan tes tidak sah')
  return r.data
}

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())

beforeEach(async () => {
  await db.pool.query('DELETE FROM member_branches')
  await db.pool.query('DELETE FROM members')
  await db.pool.query('DELETE FROM households')
  await db.pool.query('DELETE FROM churches')
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('jemaat di Postgres sungguhan', () => {
  it('pageMembers: halaman bernomor urut nama + jumlah seluruhnya', async () => {
    const m = await import('@/lib/data/members')
    const all = (await m.listMembers(PUSAT)).items
    const p1 = await m.pageMembers(PUSAT, 1, 2)
    expect(p1.count).toBe(all.length)
    expect(p1.items.map((x) => x.id)).toEqual(all.slice(0, 2).map((x) => x.id))
    const p2 = await m.pageMembers(PUSAT, 2, 2)
    expect(p2.items.map((x) => x.id)).toEqual(all.slice(2, 4).map((x) => x.id))
  })
  it('membuat dengan rumah tangga baru → membaca → daftar per cabang', async () => {
    const m = await import('@/lib/data/members')
    const r = await m.createMember(
      PUSAT,
      input({
        nickname: 'Bud',
        sex: 'L',
        birthDay: '5',
        birthMonth: '6',
        birthYear: '1990',
        wa: '0812-3456-7890',
        baptizedOn: '2010-01-31',
        hh: 'new',
        hhName: 'Keluarga Budi',
        hhAddress: 'Jl. A',
      }),
    )
    expect(r.ok).toBe(true)
    const id = r.ok ? r.id : ''
    expect(await m.getMember(PUSAT, id)).toMatchObject({
      fullName: 'Budi Baru',
      nickname: 'Bud',
      sex: 'L',
      birthDay: 5,
      birthMonth: 6,
      birthYear: 1990,
      wa: '6281234567890',
      baptizedOn: '2010-01-31',
      sidiOn: null,
      branchStatus: 'tetap',
      lifeStatus: 'hidup',
      household: { name: 'Keluarga Budi', address: 'Jl. A' },
    })
    expect(await m.getMember(TIMUR, id)).toBeNull()
    expect((await m.listMembers(PUSAT)).items.map((i) => i.id)).toEqual([id])
    expect((await m.listMembers(TIMUR)).items).toEqual([])
    expect(await m.listHouseholds(PUSAT)).toEqual([
      { id: expect.any(String), name: 'Keluarga Budi' },
    ])
    expect(await m.listHouseholds(TIMUR)).toEqual([])
  })
  it('paginasi keyset dan pencarian (termasuk karakter LIKE)', async () => {
    const m = await import('@/lib/data/members')
    for (let i = 0; i < 53; i++)
      await m.createMember(PUSAT, input({ fullName: `Warga ${String(i).padStart(2, '0')}` }))
    await m.createMember(PUSAT, input({ fullName: '100% Setia', nickname: 'Setia_1' }))
    const p1 = await m.listMembers(PUSAT)
    expect(p1.items).toHaveLength(50)
    const p2 = await m.listMembers(PUSAT, p1.next!)
    expect(p2.items).toHaveLength(4)
    expect(p2.next).toBeNull()
    expect(new Set([...p1.items, ...p2.items].map((i) => i.id)).size).toBe(54)
    expect((await m.searchMembers(PUSAT, '100%')).map((i) => i.fullName)).toEqual(['100% Setia'])
    expect(await m.searchMembers(PUSAT, '%')).toHaveLength(1)
    expect((await m.searchMembers(PUSAT, 'setia_')).map((i) => i.fullName)).toEqual(['100% Setia'])
    expect(await m.searchMembers(TIMUR, 'warga')).toEqual([])
  })
  it('mengubah isian, status cabang, rumah tangga; cabang lain ditolak; rumah tangga asing ditolak', async () => {
    const m = await import('@/lib/data/members')
    const a = await m.createMember(PUSAT, input({ hh: 'new', hhName: 'Keluarga A' }))
    const id = a.ok ? a.id : ''
    const hid = (await m.getMember(PUSAT, id))!.household!.id
    expect(
      await m.updateMember(
        PUSAT,
        id,
        input({ fullName: 'Budi Diubah', branchStatus: 'melayani', hh: hid }),
      ),
    ).toEqual({ ok: true, id })
    expect(await m.getMember(PUSAT, id)).toMatchObject({
      fullName: 'Budi Diubah',
      branchStatus: 'melayani',
      household: { id: hid },
    })
    expect(await m.updateMember(PUSAT, id, input({ hh: 'none' }))).toEqual({ ok: true, id })
    expect((await m.getMember(PUSAT, id))?.household).toBeNull()
    expect(await m.updateMember(TIMUR, id, input())).toEqual({ ok: false, reason: 'not_found' })
    // rumah tangga yang tidak punya anggota di cabang ini / tidak ada
    expect(await m.updateMember(PUSAT, id, input({ hh: hid }))).toEqual({
      ok: false,
      reason: 'household',
    })
    expect(await m.createMember(TIMUR, input({ hh: hid }))).toEqual({
      ok: false,
      reason: 'household',
    })
    expect(
      await m.createMember(PUSAT, input({ hh: '11111111-1111-4111-8111-111111111111' })),
    ).toEqual({ ok: false, reason: 'household' })
  })
  it('batasan skema: WA, bulan, dan tanggal lahir tanpa bulan ditolak', async () => {
    const q = (sql: string) => db.pool.query(sql)
    await expect(q(`INSERT INTO members (full_name, wa) VALUES ('X', '0812')`)).rejects.toThrow()
    await expect(
      q(`INSERT INTO members (full_name, birth_month) VALUES ('X', 13)`),
    ).rejects.toThrow()
    await expect(q(`INSERT INTO members (full_name, birth_day) VALUES ('X', 5)`)).rejects.toThrow()
    const ins = await db.pool.query(`INSERT INTO members (full_name) VALUES ('Y') RETURNING id`)
    await expect(
      q(
        `INSERT INTO member_branches (member_id, branch_id, status) VALUES ('${ins.rows[0].id}', '${PUSAT}', 'vip')`,
      ),
    ).rejects.toThrow()
  })
})
