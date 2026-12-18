import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES, DEMO_KOMSEL } from '@/lib/mock/fixtures'

const query = vi.fn()
vi.mock('@/lib/db/client', () => ({ getPool: () => ({ query }) }))

const base = { BETTER_AUTH_SECRET: 'x'.repeat(32), NEXT_PUBLIC_APP_URL: 'http://localhost:3000' }
const input = {
  name: 'Komsel Baru',
  dayOfWeek: 4,
  startTime: '20:00',
  area: 'Wilayah Baru',
  description: '',
  leaderNickname: '',
  status: 'aktif' as const,
}

afterEach(() => {
  vi.unstubAllEnvs()
  query.mockReset()
})

async function load(mock: boolean) {
  vi.resetModules()
  const env = mock
    ? { USE_MOCK_DATA: 'true' }
    : { USE_MOCK_DATA: 'false', DATABASE_URL: 'postgresql://u:p@host.example/db' }
  for (const [k, v] of Object.entries({ ...base, ...env })) vi.stubEnv(k, v)
  const m = await import('./komsel')
  m.resetMockKomsel()
  return m
}

describe('komsel mode mock', () => {
  it('publik hanya yang tampil, urut hari lalu jam; pengurus melihat semua milik cabangnya', async () => {
    const m = await load(true)
    const all = await m.listActiveKomsel()
    expect(all).toHaveLength(DEMO_KOMSEL.length)
    expect(all.map((k) => k.dayOfWeek)).toEqual([...all.map((k) => k.dayOfWeek)].sort())
    const id = await m.createKomsel(DEMO_BRANCHES[0].id, { ...input, status: 'disembunyikan' })
    expect(await m.listActiveKomsel()).toHaveLength(DEMO_KOMSEL.length)
    const own = await m.listKomselForBranch(DEMO_BRANCHES[0].id)
    expect(own.some((k) => k.id === id)).toBe(true)
    expect(own.every((k) => k.branchId === DEMO_BRANCHES[0].id)).toBe(true)
  })
  it('ubah, ambil, dan hapus; id tak dikenal → false/null', async () => {
    const m = await load(true)
    const id = await m.createKomsel(DEMO_BRANCHES[1].id, input)
    expect(await m.updateKomsel(id, { ...input, name: 'Diubah' })).toBe(true)
    expect((await m.getKomsel(id))?.name).toBe('Diubah')
    expect(await m.deleteKomsel(id)).toBe(true)
    expect(await m.getKomsel(id)).toBeNull()
    expect(await m.updateKomsel(id, input)).toBe(false)
    expect(await m.deleteKomsel(id)).toBe(false)
    expect(query).not.toHaveBeenCalled()
  })
})

describe('komsel mode database', () => {
  const row = {
    id: 'k1',
    branch_id: 'b1',
    branch_name: 'Pusat',
    name: 'N',
    day_of_week: 5,
    start_time: '19:00',
    area: 'A',
    description: '',
    leader_nickname: 'Kak X',
    status: 'aktif',
  }
  it('memetakan baris dan memakai parameter', async () => {
    const m = await load(false)
    query.mockResolvedValue({ rows: [row] })
    expect(await m.listActiveKomsel()).toEqual([
      {
        id: 'k1',
        branchId: 'b1',
        branchName: 'Pusat',
        name: 'N',
        dayOfWeek: 5,
        startTime: '19:00',
        area: 'A',
        description: '',
        leaderNickname: 'Kak X',
        status: 'aktif',
      },
    ])
    await m.listKomselForBranch('b1')
    expect(query.mock.calls[1][1]).toEqual(['b1'])
    query.mockResolvedValue({ rows: [{ ...row, status: 'disembunyikan' }] })
    expect((await m.getKomsel('k1'))?.status).toBe('disembunyikan')
    query.mockResolvedValue({ rows: [] })
    expect(await m.getKomsel('x')).toBeNull()
  })
  it('buat/ubah/hapus', async () => {
    const m = await load(false)
    query.mockResolvedValueOnce({ rows: [{ id: 'baru' }] })
    expect(await m.createKomsel('b1', input)).toBe('baru')
    expect(query.mock.calls[0][1]).toEqual([
      'b1',
      'Komsel Baru',
      4,
      '20:00',
      'Wilayah Baru',
      '',
      '',
      'aktif',
    ])
    query.mockResolvedValueOnce({ rows: [{ id: 'baru' }] })
    expect(await m.updateKomsel('baru', input)).toBe(true)
    query.mockResolvedValueOnce({ rows: [] })
    expect(await m.updateKomsel('x', input)).toBe(false)
    query.mockResolvedValueOnce({ rows: [{ id: 'baru' }] })
    expect(await m.deleteKomsel('baru')).toBe(true)
    query.mockResolvedValueOnce({ rows: [] })
    expect(await m.deleteKomsel('x')).toBe(false)
  })
})
