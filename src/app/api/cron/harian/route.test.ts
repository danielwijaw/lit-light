import { afterEach, describe, expect, it, vi } from 'vitest'

const runDaily = vi.fn()
vi.mock('@/lib/jobs/daily', () => ({ runDaily: () => runDaily() }))

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
const SECRET = 'c'.repeat(32)
async function load(extra: Record<string, string> = {}) {
  vi.resetModules()
  for (const [k, v] of Object.entries({ ...base, ...extra })) vi.stubEnv(k, v)
  runDaily
    .mockReset()
    .mockResolvedValue({ guestsPurged: 0, prayerPurged: 0, devotionalPush: 'none' })
  return import('./route')
}
afterEach(() => vi.unstubAllEnvs())
const req = (auth?: string) =>
  new Request('http://localhost/api/cron/harian', { headers: auth ? { authorization: auth } : {} })

describe('GET /api/cron/harian', () => {
  it('tanpa CRON_SECRET → 503 dan tidak menjalankan apa pun', async () => {
    const { GET } = await load({ CRON_SECRET: '' })
    expect((await GET(req(`Bearer ${SECRET}`))).status).toBe(503)
    expect(runDaily).not.toHaveBeenCalled()
  })
  it('rahasia salah/tanpa header/panjang beda → 401', async () => {
    const { GET } = await load({ CRON_SECRET: SECRET })
    for (const a of [undefined, 'Bearer salah', `Bearer ${'d'.repeat(32)}`, SECRET])
      expect((await GET(req(a))).status, String(a)).toBe(401)
    expect(runDaily).not.toHaveBeenCalled()
  })
  it('rahasia benar → 200 + hasil, tidak di-cache', async () => {
    const { GET } = await load({ CRON_SECRET: SECRET })
    const res = await GET(req(`Bearer ${SECRET}`))
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual({ guestsPurged: 0, prayerPurged: 0, devotionalPush: 'none' })
  })
})
