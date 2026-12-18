import { afterEach, describe, expect, it, vi } from 'vitest'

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
  return (await import('./welcome')).getWelcome
}
async function loadAll(env: Record<string, string>) {
  vi.resetModules()
  for (const [k, v] of Object.entries({ ...base, ...env })) vi.stubEnv(k, v)
  return import('./welcome')
}

describe('getWelcome', () => {
  it('mode mock: bawaan + nomor penyambut demo', async () => {
    const w = await (await load({ USE_MOCK_DATA: 'true' }))()
    expect(w.waContact).toBe('628100000000')
    expect(w.duration).toContain('90 menit')
  })
  it('database: isian gereja menimpa bawaan', async () => {
    query.mockResolvedValue({ rows: [{ content: { duration: '2 jam' } }] })
    const w = await (
      await load({ USE_MOCK_DATA: 'false', DATABASE_URL: 'postgresql://u:p@h.example/d' })
    )()
    expect(w.duration).toBe('2 jam')
    expect(w.style).toContain('Pujian')
  })
  it('database kosong atau rusak → bawaan', async () => {
    const get = await load({ USE_MOCK_DATA: 'false', DATABASE_URL: 'postgresql://u:p@h.example/d' })
    query.mockResolvedValue({ rows: [] })
    expect((await get()).waContact).toBe('')
    query.mockResolvedValue({ rows: [{ content: { waContact: 'bukan-nomor' } }] })
    expect((await get()).waContact).toBe('')
  })
})

describe('saveWelcome', () => {
  it('mode mock: tersimpan di memori dan dibaca lagi; reset kembali ke bawaan', async () => {
    const m = await loadAll({ USE_MOCK_DATA: 'true' })
    const { DEFAULT_WELCOME } = await import('@/lib/guests/welcome')
    await m.saveWelcome({ ...DEFAULT_WELCOME, dress: 'Batik' })
    expect((await m.getWelcome()).dress).toBe('Batik')
    m.resetMockWelcome()
    expect((await m.getWelcome()).dress).toContain('Bebas')
  })
  it('database: satu upsert berparameter, isi sebagai JSON', async () => {
    const m = await loadAll({
      USE_MOCK_DATA: 'false',
      DATABASE_URL: 'postgresql://u:p@h.example/d',
    })
    const { DEFAULT_WELCOME } = await import('@/lib/guests/welcome')
    query.mockResolvedValue({ rows: [] })
    await m.saveWelcome({ ...DEFAULT_WELCOME, dress: 'Batik' })
    expect(query).toHaveBeenCalledTimes(1)
    expect(query.mock.calls[0][0]).toContain('ON CONFLICT (church_id)')
    expect(JSON.parse(query.mock.calls[0][1][0])).toMatchObject({ dress: 'Batik', photo: null })
  })
})
