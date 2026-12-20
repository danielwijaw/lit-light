import { afterEach, describe, expect, it, vi } from 'vitest'

const query = vi.fn()
vi.mock('@/lib/db/client', () => ({ getPool: () => ({ query }) }))
// Berkas ini menguji modul aslinya, bukan tiruan global dari tests/setup.ts.
vi.unmock('@/lib/data/branches')

const base = { BETTER_AUTH_SECRET: 'x'.repeat(32), NEXT_PUBLIC_APP_URL: 'http://localhost:3000' }
const input = { name: 'Cabang Baru', address: 'Jl. Baru 9', mapsUrl: '' }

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
  const m = await import('./branches')
  m.resetMockBranches()
  return m
}

describe('cabang (mock)', () => {
  it('demo: dua cabang; yang lain = tanpa cabang utama; tambah dan ubah di memori', async () => {
    const m = await load(true)
    expect((await m.listBranches()).map((b) => b.name)).toEqual(['Cabang Pusat', 'Cabang Timur'])
    expect((await m.listOtherBranches()).map((b) => b.name)).toEqual(['Cabang Timur'])
    const id = await m.createBranch(input)
    expect((await m.listBranchDetails()).at(-1)).toEqual({ id, ...input })
    expect(await m.updateBranch(id, { ...input, name: 'Ganti' })).toBe(true)
    expect((await m.listBranchDetails()).at(-1)?.name).toBe('Ganti')
    expect(await m.updateBranch('tidak-ada', input)).toBe(false)
  })
})

describe('cabang (Postgres)', () => {
  it('daftar memakai alamat dan tautan peta; tambah mengisi gereja pertama; ubah memeriksa baris', async () => {
    const m = await load(false)
    query.mockResolvedValueOnce({
      rows: [{ id: 'a', name: 'Pusat', address: 'Jl. 1', maps_url: '' }],
    })
    expect(await m.listBranchDetails()).toEqual([
      { id: 'a', name: 'Pusat', address: 'Jl. 1', mapsUrl: '' },
    ])
    query.mockResolvedValueOnce({ rows: [] })
    await m.createBranch(input)
    expect(query.mock.calls[1][0]).toContain('INSERT INTO branches')
    expect(query.mock.calls[1][1].slice(1)).toEqual(['Cabang Baru', 'Jl. Baru 9', ''])
    query.mockResolvedValueOnce({ rows: [{ id: 'a' }] })
    expect(await m.updateBranch('a', input)).toBe(true)
    query.mockResolvedValueOnce({ rows: [] })
    expect(await m.updateBranch('b', input)).toBe(false)
  })
})
