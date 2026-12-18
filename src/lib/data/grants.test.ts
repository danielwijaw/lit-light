import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEMO_ADMIN, DEMO_BRANCHES, DEMO_SECRETARY } from '@/lib/mock/fixtures'

const query = vi.fn()
vi.mock('@/lib/db/client', () => ({ getPool: () => ({ query }) }))

const base = { BETTER_AUTH_SECRET: 'x'.repeat(32), NEXT_PUBLIC_APP_URL: 'http://localhost:3000' }
afterEach(() => {
  vi.unstubAllEnvs()
  query.mockReset()
})

async function load(env: Record<string, string>) {
  vi.resetModules()
  for (const [k, v] of Object.entries({ ...base, ...env })) vi.stubEnv(k, v)
  return (await import('./grants')).getGrants
}

describe('getGrants', () => {
  it('mode mock: peran demo; pengguna tak dikenal tanpa peran', async () => {
    const getGrants = await load({ USE_MOCK_DATA: 'true' })
    expect(await getGrants(DEMO_ADMIN.id)).toEqual([{ role: 'church_admin', branchId: null }])
    expect(await getGrants(DEMO_SECRETARY.id)).toEqual([
      { role: 'secretary', branchId: DEMO_BRANCHES[0].id },
    ])
    expect(await getGrants('tidak-ada')).toEqual([])
    expect(query).not.toHaveBeenCalled()
  })

  it('mode database: memetakan baris dan membuang peran tak dikenal', async () => {
    query.mockResolvedValue({
      rows: [
        { role: 'church_admin', branch_id: null },
        { role: 'treasurer', branch_id: 'b1' },
        { role: 'hacker', branch_id: null },
      ],
    })
    const getGrants = await load({
      USE_MOCK_DATA: 'false',
      DATABASE_URL: 'postgresql://u:p@host.example/db',
    })
    expect(await getGrants('u1')).toEqual([
      { role: 'church_admin', branchId: null },
      { role: 'treasurer', branchId: 'b1' },
    ])
    expect(query.mock.calls[0][1]).toEqual(['u1'])
  })
})

describe('kelola peran (mode demo)', () => {
  async function demo() {
    vi.resetModules()
    for (const [k, v] of Object.entries({ ...base, USE_MOCK_DATA: 'true' })) vi.stubEnv(k, v)
    return import('./grants')
  }
  const B = DEMO_BRANCHES[1].id

  it('listStaff memuat akun demo dengan perannya', async () => {
    const g = await demo()
    const staff = await g.listStaff()
    expect(staff.map((s) => s.userId)).toEqual([DEMO_ADMIN.id, DEMO_SECRETARY.id])
    expect(staff[1]!.grants).toEqual([{ role: 'secretary', branchId: DEMO_BRANCHES[0].id }])
  })
  it('memberi peran: ok, duplikat, akun tak ada; langsung terbaca getGrants', async () => {
    const g = await demo()
    expect(await g.addGrant(DEMO_SECRETARY.id, { role: 'treasurer', branchId: B }, 'x')).toBe('ok')
    expect(await g.addGrant(DEMO_SECRETARY.id, { role: 'treasurer', branchId: B }, 'x')).toBe(
      'duplicate',
    )
    expect(await g.addGrant('tidak-ada', { role: 'pastor', branchId: B }, 'x')).toBe('no_user')
    expect(await g.getGrants(DEMO_SECRETARY.id)).toContainEqual({ role: 'treasurer', branchId: B })
    g.resetMockGrants()
    expect(await g.getGrants(DEMO_SECRETARY.id)).toHaveLength(1)
  })
  it('mencabut peran; Admin Gereja terakhir ditolak; tak ada → not_found', async () => {
    const g = await demo()
    const sek = { role: 'secretary' as const, branchId: DEMO_BRANCHES[0].id }
    expect(await g.removeGrant(DEMO_SECRETARY.id, sek)).toBe('ok')
    expect(await g.removeGrant(DEMO_SECRETARY.id, sek)).toBe('not_found')
    const admin = { role: 'church_admin' as const, branchId: null }
    expect(await g.removeGrant(DEMO_ADMIN.id, admin)).toBe('last_admin')
    expect(await g.addGrant(DEMO_SECRETARY.id, admin, 'x')).toBe('ok')
    expect(await g.removeGrant(DEMO_ADMIN.id, admin)).toBe('ok')
  })
})

describe('kelola peran (mode database)', () => {
  async function db() {
    vi.resetModules()
    for (const [k, v] of Object.entries({
      ...base,
      USE_MOCK_DATA: 'false',
      DATABASE_URL: 'postgresql://u:p@host.example/db',
    }))
      vi.stubEnv(k, v)
    return import('./grants')
  }
  it('listStaff mengelompokkan baris per akun dan membuang peran tak dikenal', async () => {
    query.mockResolvedValue({
      rows: [
        { id: 'a', name: 'A', email: 'a@x', role: 'church_admin', branch_id: null },
        { id: 'a', name: 'A', email: 'a@x', role: 'treasurer', branch_id: 'b1' },
        { id: 'b', name: 'B', email: 'b@x', role: null, branch_id: null },
        { id: 'c', name: 'C', email: 'c@x', role: 'hacker', branch_id: null },
      ],
    })
    const g = await db()
    const staff = await g.listStaff()
    expect(staff).toHaveLength(3)
    expect(staff[0]!.grants).toEqual([
      { role: 'church_admin', branchId: null },
      { role: 'treasurer', branchId: 'b1' },
    ])
    expect(staff[1]!.grants).toEqual([])
    expect(staff[2]!.grants).toEqual([])
  })
  it('addGrant: akun tak ada, duplikat, berhasil', async () => {
    const g = await db()
    query.mockResolvedValueOnce({ rows: [] })
    expect(await g.addGrant('x', { role: 'pastor', branchId: 'b' }, 'u')).toBe('no_user')
    query.mockResolvedValueOnce({ rows: [{}] }).mockResolvedValueOnce({ rows: [] })
    expect(await g.addGrant('x', { role: 'pastor', branchId: 'b' }, 'u')).toBe('duplicate')
    query.mockResolvedValueOnce({ rows: [{}] }).mockResolvedValueOnce({ rows: [{ id: '1' }] })
    expect(await g.addGrant('x', { role: 'pastor', branchId: 'b' }, 'u')).toBe('ok')
  })
  it('removeGrant: ok, admin terakhir, tak ada', async () => {
    const g = await db()
    const adm = { role: 'church_admin' as const, branchId: null }
    query.mockResolvedValueOnce({ rows: [{ id: '1' }] })
    expect(await g.removeGrant('x', adm)).toBe('ok')
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{}] })
    expect(await g.removeGrant('x', adm)).toBe('last_admin')
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] })
    expect(await g.removeGrant('x', adm)).toBe('not_found')
  })
})
