import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Env } from '@/lib/env'

const betterAuth = vi.fn((options: unknown) => ({ marker: 'auth', options }))
vi.mock('better-auth', () => ({ betterAuth: (o: unknown) => betterAuth(o) }))
vi.mock('better-auth/next-js', () => ({ nextCookies: () => ({ id: 'next-cookies' }) }))
vi.mock('better-auth/plugins', () => ({
  twoFactor: () => ({ id: 'two-factor' }),
  username: () => ({ id: 'username' }),
}))
const pool = { fake: 'pool' }
vi.mock('@/lib/db/client', () => ({ getPool: () => pool }))

const env: Env = {
  USE_MOCK_DATA: false,
  DATABASE_URL: 'postgresql://u:p@host.example/db',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'https://gereja.example',
}

beforeEach(() => {
  vi.resetModules()
  betterAuth.mockClear()
})

describe('authOptions', () => {
  it('menutup pendaftaran publik, mewajibkan password min. 8 karakter (D-70), dan memakai rate limit database', async () => {
    const { authOptions } = await import('./auth')
    const o = authOptions(env)
    expect(o.emailAndPassword).toMatchObject({ disableSignUp: true, minPasswordLength: 8 })
    expect(o.rateLimit).toMatchObject({ enabled: true, storage: 'database' })
    expect(o.trustedOrigins).toEqual(['https://gereja.example'])
    expect(o.database).toBe(pool)
    expect(o.session?.freshAge).toBe(300)
  })

  it('memasang plugin 2FA, nama pengguna, dan cookie Next.js', async () => {
    const { authOptions } = await import('./auth')
    const ids = (authOptions(env).plugins ?? []).map((p) => p.id)
    expect(ids).toEqual(['two-factor', 'username', 'next-cookies'])
  })

  it('mengaktifkan Google hanya bila kredensialnya lengkap', async () => {
    const { authOptions } = await import('./auth')
    expect(authOptions(env).socialProviders).toBeUndefined()
    const withGoogle = authOptions({ ...env, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'sec' })
    expect(withGoogle.socialProviders?.google).toEqual({ clientId: 'id', clientSecret: 'sec' })
  })
})

describe('authOptions mode mock', () => {
  it('memakai basis data memori, rate limit memori, dan cookie cache — bukan Pool', async () => {
    const { authOptions } = await import('./auth')
    const o = authOptions({ ...env, USE_MOCK_DATA: true })
    expect(typeof o.database).toBe('function')
    expect(o.database).not.toBe(pool)
    expect(o.rateLimit).toMatchObject({ storage: 'memory' })
    expect(o.session?.cookieCache).toMatchObject({ enabled: true })
  })
})

describe('getAuth', () => {
  it('dibuat sekali dari env dan dipakai ulang', async () => {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, String(v))
    const { getAuth } = await import('./auth')
    expect(getAuth()).toBe(getAuth())
    expect(betterAuth).toHaveBeenCalledTimes(1)
    vi.unstubAllEnvs()
  })
})
