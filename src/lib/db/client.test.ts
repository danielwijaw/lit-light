import { afterEach, describe, expect, it, vi } from 'vitest'

const ctor = vi.fn()
vi.mock('@neondatabase/serverless', () => ({
  Pool: class {
    constructor(options: unknown) {
      ctor(options)
    }
  },
}))

afterEach(() => {
  vi.unstubAllEnvs()
  ctor.mockClear()
})

describe('getPool', () => {
  it('membuat satu Pool dari DATABASE_URL dan memakainya ulang', async () => {
    vi.resetModules()
    vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
    vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
    const { getPool } = await import('./client')

    expect(getPool()).toBe(getPool())
    expect(ctor).toHaveBeenCalledTimes(1)
    expect(ctor).toHaveBeenCalledWith({ connectionString: 'postgresql://u:p@host.example/db' })
  })

  it('menolak bila DATABASE_URL tidak ada', async () => {
    vi.resetModules()
    vi.stubEnv('USE_MOCK_DATA', 'true')
    vi.stubEnv('DATABASE_URL', '')
    vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
    const { getPool } = await import('./client')
    expect(() => getPool()).toThrow('DATABASE_URL belum diisi')
  })
})
