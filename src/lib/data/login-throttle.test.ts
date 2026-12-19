import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const query = vi.fn()
vi.mock('@/lib/db/client', () => ({ getPool: () => ({ query }) }))

const base = { BETTER_AUTH_SECRET: 'x'.repeat(32), NEXT_PUBLIC_APP_URL: 'http://localhost:3000' }
async function load(env: Record<string, string>) {
  vi.resetModules()
  for (const [k, v] of Object.entries({ ...base, ...env })) vi.stubEnv(k, v)
  return import('./login-throttle')
}
beforeEach(() => query.mockReset())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('mode mock', () => {
  it('terkunci setelah 5 gagal; huruf besar/kecil dan spasi disamakan; berhasil membersihkan', async () => {
    const t = await load({ USE_MOCK_DATA: 'true' })
    expect(await t.isLoginLocked('sari')).toBe(false)
    for (let i = 0; i < t.MAX_FAILURES; i++) await t.recordLoginFailure(i % 2 ? ' SARI ' : 'sari')
    expect(await t.isLoginLocked('Sari')).toBe(true)
    expect(await t.isLoginLocked('orang-lain')).toBe(false)
    await t.clearLoginFailures('sari')
    expect(await t.isLoginLocked('sari')).toBe(false)
    expect(query).not.toHaveBeenCalled()
  })

  it('kunci berakhir setelah 15 menit', async () => {
    vi.useFakeTimers()
    const t = await load({ USE_MOCK_DATA: 'true' })
    for (let i = 0; i < t.MAX_FAILURES; i++) await t.recordLoginFailure('sari')
    expect(await t.isLoginLocked('sari')).toBe(true)
    vi.advanceTimersByTime((t.WINDOW_MINUTES + 1) * 60_000)
    expect(await t.isLoginLocked('sari')).toBe(false)
  })
})

describe('mode database', () => {
  const env = { USE_MOCK_DATA: 'false', DATABASE_URL: 'postgresql://u:p@h.example/db' }

  it('mengunci bila jumlah gagal dalam jendela ≥ batas; yang disimpan hanya hash', async () => {
    const t = await load(env)
    query.mockResolvedValueOnce({ rows: [{ n: 4 }] }).mockResolvedValueOnce({ rows: [{ n: 5 }] })
    expect(await t.isLoginLocked('sari')).toBe(false)
    expect(await t.isLoginLocked('sari')).toBe(true)
    const key = query.mock.calls[0]![1][0] as string
    expect(key).toMatch(/^[0-9a-f]{64}$/)
    expect(key).not.toContain('sari')
  })

  it('mencatat gagal lalu membuang baris lama; membersihkan saat berhasil', async () => {
    const t = await load(env)
    query.mockResolvedValue({ rows: [] })
    await t.recordLoginFailure('sari')
    expect(query.mock.calls[0]![0]).toContain('INSERT INTO login_attempts')
    expect(query.mock.calls[1]![0]).toContain('DELETE FROM login_attempts')
    await t.clearLoginFailures('sari')
    expect(query.mock.calls[2]![0]).toContain('DELETE FROM login_attempts WHERE key_hash')
  })

  it('tanpa baris hasil dianggap tidak terkunci', async () => {
    const t = await load(env)
    query.mockResolvedValue({ rows: [] })
    expect(await t.isLoginLocked('sari')).toBe(false)
  })
})
