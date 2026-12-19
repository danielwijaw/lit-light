import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllEnvs())
async function load() {
  vi.resetModules()
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  vi.stubEnv('USE_MOCK_DATA', 'true')
  return { m: await import('./media'), j: await import('./job-runs') }
}

describe('kebersihan media, mode demo', () => {
  it('tidak ada yang dilacak: semuanya kosong', async () => {
    const { m } = await load()
    const now = new Date()
    expect(await m.restoreReferencedMedia()).toBe(0)
    expect(await m.markOrphanMedia(now, 1)).toBe(0)
    expect(await m.listExpiredMedia(now, 1)).toEqual([])
    expect(await m.listMarkedMedia()).toEqual([])
    expect(await m.getMarkedMedia('x')).toBeNull()
    await m.deleteMediaRow('x')
  })
  it('gerbang tugas berkala di memori', async () => {
    const { j } = await load()
    const t = new Date('2026-12-20T05:00:00Z')
    expect(await j.claimJobRun('a', t, 1000)).toBe(true)
    expect(await j.claimJobRun('a', new Date(t.getTime() + 500), 1000)).toBe(false)
    expect(await j.claimJobRun('a', new Date(t.getTime() + 1000), 1000)).toBe(true)
    j.resetMockJobRuns()
    expect(await j.claimJobRun('a', t, 1000)).toBe(true)
  })
})
