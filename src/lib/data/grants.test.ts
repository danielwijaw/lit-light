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
