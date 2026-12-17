import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { memberFromForm } from '@/lib/members/schema'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const PUSAT = DEMO_BRANCHES[0].id
const TIMUR = DEMO_BRANCHES[1].id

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

const make = async (m: typeof import('@/lib/data/members'), o: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(o)) fd.set(k, v)
  const r = memberFromForm(fd)
  if (!r.success) throw new Error('tidak sah')
  const c = await m.createMember(PUSAT, r.data)
  if (!c.ok) throw new Error('gagal')
  return c.id
}

describe('arsip jemaat di Postgres sungguhan', () => {
  it('arsipkan → keluar dari daftar/cari/ekspor/pilihan; tetap ada di arsip; pulihkan', async () => {
    const m = await import('@/lib/data/members')
    const f = await import('@/lib/data/family')
    const a = await make(m, { fullName: 'Budi Pindah', hh: 'new', hhName: 'Kel P' })
    const b = await make(m, { fullName: 'Cici Tetap' })
    expect(await m.archiveMember(PUSAT, a, { reason: 'pindah', on: '2026-11-30' })).toBe('ok')
    expect(await m.archiveMember(PUSAT, a, { reason: 'pindah', on: '2026-11-30' })).toBe('already')

    expect((await m.listMembers(PUSAT)).items.map((x) => x.fullName)).not.toContain('Budi Pindah')
    expect(await m.searchMembers(PUSAT, 'Budi')).toEqual([])
    expect((await m.listAllMembers(PUSAT)).map((x) => x.fullName)).not.toContain('Budi Pindah')
    expect((await m.listAllMembers(PUSAT, 'all')).map((x) => x.fullName)).toContain('Budi Pindah')
    expect((await m.listHouseholds(PUSAT)).map((h) => h.name)).not.toContain('Kel P')
    expect((await f.listLinkOptions(PUSAT, b)).map((o) => o.fullName)).not.toContain('Budi Pindah')
    expect(await m.listArchived(PUSAT)).toEqual([
      { id: a, fullName: 'Budi Pindah', on: '2026-11-30', reason: 'pindah' },
    ])
    expect((await m.getMember(PUSAT, a))!.archive).toEqual({ on: '2026-11-30', reason: 'pindah' })

    const fd = new FormData()
    fd.set('fullName', 'Ganti')
    const parsed = memberFromForm(fd)
    if (!parsed.success) throw new Error('tidak sah')
    expect(await m.updateMember(PUSAT, a, parsed.data)).toEqual({ ok: false, reason: 'not_found' })

    expect(await m.restoreMember(PUSAT, a)).toBe('ok')
    expect(await m.restoreMember(PUSAT, a)).toBe('not_archived')
    expect((await m.listMembers(PUSAT)).items.map((x) => x.fullName)).toContain('Budi Pindah')
    expect(await m.listArchived(PUSAT)).toEqual([])
  })

  it('meninggal menandai status; cabang lain tidak terpengaruh; alasan tanpa tanggal ditolak DB', async () => {
    const m = await import('@/lib/data/members')
    const a = await make(m, { fullName: 'Pak Tua' })
    await db.pool.query(
      `INSERT INTO member_branches (member_id, branch_id, status) VALUES ($1, $2, 'tetap')`,
      [a, TIMUR],
    )
    await m.archiveMember(PUSAT, a, { reason: 'meninggal', on: '2026-02-02' })
    expect((await m.getMember(PUSAT, a))!.lifeStatus).toBe('meninggal')
    expect((await m.getMember(TIMUR, a))!.archive).toBeNull()
    expect(
      await m.archiveMember(TIMUR, '99999999-9999-4999-8999-999999999999', {
        reason: 'pindah',
        on: '2026-01-01',
      }),
    ).toBe('not_found')
    await expect(
      db.pool.query(`UPDATE member_branches SET left_on = '2026-01-01' WHERE member_id = $1`, [a]),
    ).rejects.toThrow()
  })
})
