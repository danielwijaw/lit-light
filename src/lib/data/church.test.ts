import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEMO_CHURCH } from '@/lib/mock/fixtures'

vi.mock('next/cache', () => ({ cacheLife: () => {}, cacheTag: () => {} }))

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
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'c1',
            name: 'GKI Contoh',
            tagline: null,
            city: 'Bogor',
            address: 'Jl. Contoh 1',
            office_hours: 'Sen–Jum',
            office_wa: '6281234567890',
            greeter_name: 'Bu Sari',
            logo_path: 'logo.png',
            theme: 'zaitun',
          },
        ],
      })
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
      city: 'Bogor',
      address: 'Jl. Contoh 1',
      officeHours: 'Sen–Jum',
      officeWa: '6281234567890',
      greeterName: 'Bu Sari',
      logoPath: 'logo.png',
      theme: 'zaitun',
      serviceTimes: [{ dayOfWeek: 0, startTime: '07:00', label: 'Ibadah Raya' }],
    })
    expect(query.mock.calls[1][1]).toEqual(['c1'])
  })

  it('mode database: kolom kosong/tema tak dikenal → bawaan (tanpa logo, Pelita)', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 'c1', name: 'G', theme: 'ungu' }] })
      .mockResolvedValueOnce({ rows: [] })
    const getChurchProfile = await load({
      USE_MOCK_DATA: 'false',
      DATABASE_URL: 'postgresql://u:p@host.example/db',
    })
    expect(await getChurchProfile()).toMatchObject({
      city: '',
      officeWa: '',
      logoPath: null,
      theme: 'pelita',
    })
  })

  it('mode mock: demo memakai Laut, simpan mengubah di memori tanpa database', async () => {
    vi.resetModules()
    for (const [k, v] of Object.entries({ ...base, USE_MOCK_DATA: 'true' })) vi.stubEnv(k, v)
    const m = await import('./church')
    expect((await m.getChurchProfile())?.theme).toBe('laut')
    const input = {
      name: 'Baru',
      tagline: '',
      city: 'Kota',
      address: '',
      officeHours: '',
      officeWa: '',
      greeterName: '',
      theme: 'senja' as const,
    }
    await m.saveChurchProfile(input)
    expect(await m.getChurchProfile()).toMatchObject({ name: 'Baru', theme: 'senja' })
    m.resetMockChurch()
    expect((await m.getChurchProfile())?.name).toBe(DEMO_CHURCH.name)
    expect(query).not.toHaveBeenCalled()
  })

  it('mode database: saveChurchProfile meng-UPDATE satu baris dengan parameter', async () => {
    query.mockResolvedValue({ rows: [] })
    vi.resetModules()
    for (const [k, v] of Object.entries({
      ...base,
      USE_MOCK_DATA: 'false',
      DATABASE_URL: 'postgresql://u:p@host.example/db',
    }))
      vi.stubEnv(k, v)
    const { saveChurchProfile } = await import('./church')
    await saveChurchProfile({
      name: 'N',
      tagline: 'T',
      city: 'C',
      address: 'A',
      officeHours: 'H',
      officeWa: '62812',
      greeterName: 'G',
      theme: 'laut',
    })
    expect(query.mock.calls[0][0]).toContain('UPDATE churches')
    expect(query.mock.calls[0][1]).toEqual(['N', 'T', 'C', 'A', 'H', '62812', 'G', 'laut'])
  })

  it('getChurchTheme: tema profil; tanpa gereja atau gagal baca → Pelita', async () => {
    vi.resetModules()
    for (const [k, v] of Object.entries({
      ...base,
      USE_MOCK_DATA: 'false',
      DATABASE_URL: 'postgresql://u:p@host.example/db',
    }))
      vi.stubEnv(k, v)
    const { getChurchTheme } = await import('./church')
    query
      .mockResolvedValueOnce({ rows: [{ id: 'c1', name: 'G', theme: 'laut' }] })
      .mockResolvedValueOnce({ rows: [] })
    expect(await getChurchTheme()).toBe('laut')
    query.mockResolvedValueOnce({ rows: [] })
    expect(await getChurchTheme()).toBe('pelita')
    query.mockRejectedValueOnce(new Error('db down'))
    expect(await getChurchTheme()).toBe('pelita')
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
