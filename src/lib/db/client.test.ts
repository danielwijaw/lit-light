import { afterEach, describe, expect, it, vi } from 'vitest'

const neonCtor = vi.fn()
const pgCtor = vi.fn()
vi.mock('@neondatabase/serverless', () => ({
  Pool: class {
    constructor(options: unknown) {
      neonCtor(options)
    }
  },
}))
vi.mock('pg', () => ({
  default: {
    Pool: class {
      constructor(options: unknown) {
        pgCtor(options)
      }
    },
  },
}))

afterEach(() => {
  vi.unstubAllEnvs()
  neonCtor.mockClear()
  pgCtor.mockClear()
})

async function load(url: string) {
  vi.resetModules()
  vi.stubEnv('DATABASE_URL', url)
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  return import('./client')
}

describe('getPool', () => {
  it('memakai driver Neon untuk host neon.tech dan memakainya ulang', async () => {
    const url = 'postgresql://u:p@ep-x.ap-southeast-1.aws.neon.tech/db'
    const { getPool } = await load(url)

    expect(getPool()).toBe(getPool())
    expect(neonCtor).toHaveBeenCalledTimes(1)
    expect(neonCtor).toHaveBeenCalledWith({ connectionString: url })
    expect(pgCtor).not.toHaveBeenCalled()
  })

  it('memakai pg untuk Postgres biasa (Docker/self-hosted)', async () => {
    const url = 'postgresql://u:p@db:5432/litlight'
    const { getPool } = await load(url)

    expect(getPool()).toBe(getPool())
    expect(pgCtor).toHaveBeenCalledTimes(1)
    expect(pgCtor).toHaveBeenCalledWith({ connectionString: url })
    expect(neonCtor).not.toHaveBeenCalled()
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
