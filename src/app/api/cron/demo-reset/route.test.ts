import { afterEach, describe, expect, it, vi } from 'vitest'

const resetDemo = vi.fn()
vi.mock('@/lib/db/demo-reset', () => ({ resetDemo: (...a: unknown[]) => resetDemo(...a) }))
vi.mock('@/lib/db/client', () => ({ getPool: () => ({ pool: true }) }))

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  DATABASE_URL: 'postgresql://u:p@host.example/db',
  USE_MOCK_DATA: 'false',
  DEMO_MODE: 'true',
  CRON_SECRET: 'c'.repeat(32),
}
async function load(extra: Record<string, string> = {}) {
  vi.resetModules()
  for (const [k, v] of Object.entries({ ...base, ...extra })) vi.stubEnv(k, v)
  resetDemo.mockReset().mockResolvedValue({ tables: 50 })
  return import('./route')
}
afterEach(() => vi.unstubAllEnvs())
const req = (auth?: string) =>
  new Request('http://localhost/api/cron/demo-reset', {
    headers: auth ? { authorization: auth } : {},
  })
const OK = `Bearer ${'c'.repeat(32)}`

describe('GET /api/cron/demo-reset', () => {
  it('tanpa DEMO_MODE → 403 dan tidak menyentuh database', async () => {
    const { GET } = await load({ DEMO_MODE: 'false' })
    expect((await GET(req(OK))).status).toBe(403)
    expect(resetDemo).not.toHaveBeenCalled()
  })
  it('tanpa CRON_SECRET → 503', async () => {
    const { GET } = await load({ CRON_SECRET: '' })
    expect((await GET(req(OK))).status).toBe(503)
    expect(resetDemo).not.toHaveBeenCalled()
  })
  it('rahasia salah atau tanpa header → 401', async () => {
    const { GET } = await load()
    for (const a of [undefined, 'Bearer salah', `Bearer ${'d'.repeat(32)}`])
      expect((await GET(req(a))).status, String(a)).toBe(401)
    expect(resetDemo).not.toHaveBeenCalled()
  })
  it('mode mock → 409 (tak ada database untuk direset)', async () => {
    const { GET } = await load({ USE_MOCK_DATA: 'true' })
    expect((await GET(req(OK))).status).toBe(409)
    expect(resetDemo).not.toHaveBeenCalled()
  })
  it('semua pagar lolos → reset dijalankan, tidak di-cache', async () => {
    const { GET } = await load()
    const res = await GET(req(OK))
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual({ ok: true, tables: 50 })
    expect(resetDemo).toHaveBeenCalledTimes(1)
  })
})
