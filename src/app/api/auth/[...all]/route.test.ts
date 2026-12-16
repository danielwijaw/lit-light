import { describe, expect, it, vi } from 'vitest'

const handler = vi.fn(async () => new Response('ok'))
vi.mock('@/lib/auth/auth', () => ({ getAuth: () => ({ handler }) }))

describe('route /api/auth/[...all]', () => {
  it('meneruskan GET dan POST ke handler Better Auth', async () => {
    const { GET, POST } = await import('./route')
    const req = new Request('http://localhost/api/auth/get-session')
    expect(await (await GET(req)).text()).toBe('ok')
    expect(await (await POST(req)).text()).toBe('ok')
    expect(handler).toHaveBeenCalledTimes(2)
  })
})
