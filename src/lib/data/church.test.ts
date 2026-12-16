import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEMO_CHURCH } from '@/lib/mock/fixtures'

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
  return (await import('./church')).getChurchProfile
}

describe('getChurchProfile', () => {
  it('mode mock mengembalikan fixture tanpa menyentuh database', async () => {
    const getChurchProfile = await load({ USE_MOCK_DATA: 'true' })
    const profile = await getChurchProfile()
    expect(profile?.name).toBe(DEMO_CHURCH.name)
    expect(profile?.serviceTimes).toHaveLength(DEMO_CHURCH.serviceTimes.length)
    expect(query).not.toHaveBeenCalled()
  })

  it('mode database memetakan baris Postgres', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 'c1', name: 'GKI Contoh', tagline: null }] })
      .mockResolvedValueOnce({
        rows: [{ day_of_week: 0, start_time: '07:00', label: 'Ibadah Raya' }],
      })
    const getChurchProfile = await load({
      USE_MOCK_DATA: 'false',
      DATABASE_URL: 'postgresql://u:p@host.example/db',
    })
    expect(await getChurchProfile()).toEqual({
      name: 'GKI Contoh',
      tagline: '',
      serviceTimes: [{ dayOfWeek: 0, startTime: '07:00', label: 'Ibadah Raya' }],
    })
    expect(query.mock.calls[1][1]).toEqual(['c1'])
  })

  it('mode database tanpa data gereja → null', async () => {
    query.mockResolvedValueOnce({ rows: [] })
    const getChurchProfile = await load({
      USE_MOCK_DATA: 'false',
      DATABASE_URL: 'postgresql://u:p@host.example/db',
    })
    expect(await getChurchProfile()).toBeNull()
  })
})
