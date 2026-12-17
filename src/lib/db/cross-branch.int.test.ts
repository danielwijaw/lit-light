import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { memberFromForm } from '@/lib/members/schema'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const [PUSAT, TIMUR] = [DEMO_BRANCHES[0].id, DEMO_BRANCHES[1].id]

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  for (const t of [
    'consents',
    'relationships',
    'member_branches',
    'members',
    'households',
    'churches',
  ])
    await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

const make = async (m: typeof import('@/lib/data/members'), name: string) => {
  const fd = new FormData()
  fd.set('fullName', name)
  const r = memberFromForm(fd)
  if (!r.success) throw new Error('tidak sah')
  const c = await m.createMember(PUSAT, r.data)
  if (!c.ok) throw new Error('gagal')
  return c.id
}

describe('lintas cabang di Postgres sungguhan', () => {
  it('daftarkan juga: dua keanggotaan; ulang → exists; asal tak terdaftar → not_found', async () => {
    const m = await import('@/lib/data/members')
    const a = await make(m, 'Budi Dua')
    expect(await m.joinBranch(PUSAT, a, TIMUR, 'simpatisan')).toBe('ok')
    expect(await m.joinBranch(PUSAT, a, TIMUR, 'tetap')).toBe('exists')
    expect(await m.memberBranches(a)).toEqual([
      { branchId: PUSAT, status: 'tetap', archived: false },
      { branchId: TIMUR, status: 'simpatisan', archived: false },
    ])
    expect((await m.getMember(TIMUR, a))!.branchStatus).toBe('simpatisan')
    expect(await m.joinBranch(TIMUR, '99999999-9999-4999-8999-999999999999', PUSAT, 'tetap')).toBe(
      'not_found',
    )
  })

  it('pindahkan: arsip pindah di asal, pindahan di tujuan, cabang utama ikut; tujuan aktif → exists tanpa efek samping', async () => {
    const m = await import('@/lib/data/members')
    const a = await make(m, 'Cici Pindah')
    expect(await m.transferMember(PUSAT, a, TIMUR, '2026-12-01')).toBe('ok')
    expect((await m.getMember(PUSAT, a))!.archive).toEqual({ on: '2026-12-01', reason: 'pindah' })
    expect(await m.getMember(TIMUR, a)).toMatchObject({ branchStatus: 'pindahan', archive: null })
    const prim = await db.pool.query(
      'SELECT branch_id, is_primary FROM member_branches WHERE member_id = $1 ORDER BY branch_id',
      [a],
    )
    expect(prim.rows.map((r) => [r.branch_id, r.is_primary])).toEqual([
      [PUSAT, false],
      [TIMUR, true],
    ])
    expect(await m.transferMember(PUSAT, a, TIMUR, '2026-12-02')).toBe('already')

    const b = await make(m, 'Dodi Dua')
    await m.joinBranch(PUSAT, b, TIMUR, 'tetap')
    expect(await m.transferMember(PUSAT, b, TIMUR, '2026-12-01')).toBe('exists')
    expect((await m.getMember(PUSAT, b))!.archive).toBeNull()
  })

  it('pindah kembali ke cabang yang pernah diarsipkan mengaktifkan baris lama', async () => {
    const m = await import('@/lib/data/members')
    const a = await make(m, 'Eli Bolak-balik')
    await m.transferMember(PUSAT, a, TIMUR, '2026-01-01')
    expect(await m.transferMember(TIMUR, a, PUSAT, '2026-06-01')).toBe('ok')
    expect(await m.getMember(PUSAT, a)).toMatchObject({ archive: null, branchStatus: 'pindahan' })
    expect((await m.getMember(TIMUR, a))!.archive).toEqual({ on: '2026-06-01', reason: 'pindah' })
  })

  it('gabungan: satu baris per orang (aktif didahulukan); ubah data berlaku di semua cabang', async () => {
    const m = await import('@/lib/data/members')
    const a = await make(m, 'Fani Dua')
    await make(m, 'Gita Satu')
    await m.joinBranch(PUSAT, a, TIMUR, 'melayani')
    await m.archiveMember(PUSAT, a, { reason: 'pindah', on: '2026-01-01' })
    const all = await m.listCombinedMembers()
    expect(all.filter((x) => x.id === a)).toHaveLength(1)
    expect(all.find((x) => x.id === a)).toMatchObject({ archive: null, branchStatus: 'melayani' })
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length)
    expect(all.map((x) => x.fullName)).toContain('Gita Satu')
  })
})
