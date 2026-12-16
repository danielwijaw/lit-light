import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEMO_ADMIN, DEMO_SECRETARY } from '@/lib/mock/fixtures'

// Tanpa mock Better Auth: memakai library asli dengan basis data memori (USE_MOCK_DATA=true).
async function loadAuth() {
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'true')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  return (await import('./auth')).getAuth()
}

afterEach(() => vi.unstubAllEnvs())

describe('Better Auth mode mock (tanpa database)', () => {
  it('admin demo bisa masuk dan mendapat sesi', async () => {
    const auth = await loadAuth()
    const res = await auth.api.signInEmail({
      body: { email: DEMO_ADMIN.email, password: DEMO_ADMIN.password },
      returnHeaders: true,
    })
    expect(res.response.user.email).toBe(DEMO_ADMIN.email)
    expect(res.headers.get('set-cookie')).toContain('better-auth.session_token')
  })

  it('sekretaris demo juga bisa masuk', async () => {
    const auth = await loadAuth()
    const res = await auth.api.signInEmail({
      body: { email: DEMO_SECRETARY.email, password: DEMO_SECRETARY.password },
    })
    expect(res.user.id).toBe(DEMO_SECRETARY.id)
  })

  it('password salah ditolak', async () => {
    const auth = await loadAuth()
    await expect(
      auth.api.signInEmail({ body: { email: DEMO_ADMIN.email, password: 'salah-salah-salah' } }),
    ).rejects.toThrow()
  })

  it('pendaftaran publik ditutup', async () => {
    const auth = await loadAuth()
    const res = await auth.handler(
      new Request('http://localhost:3000/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ email: 'x@y.test', password: 'password-panjang-1', name: 'X' }),
      }),
    )
    expect(res.status).toBeGreaterThanOrEqual(400)
  })
})
