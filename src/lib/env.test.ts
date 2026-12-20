import { afterEach, describe, expect, it, vi } from 'vitest'
import { getEnv, parseEnv } from './env'

const valid = {
  DATABASE_URL: 'postgresql://u:p@host.example/db?sslmode=require',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
}

const withoutDb = () =>
  Object.fromEntries(Object.entries(valid).filter(([k]) => k !== 'DATABASE_URL'))

afterEach(() => vi.unstubAllEnvs())

describe('parseEnv: push', () => {
  it('kunci VAPID harus berpasangan; CRON_SECRET minimal 32 karakter', () => {
    const pub = { NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv' }
    expect(parseEnv({ ...valid, ...pub }).VAPID_PRIVATE_KEY).toBe('priv')
    expect(() => parseEnv({ ...valid, NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'pub' })).toThrow(
      'VAPID_PRIVATE_KEY',
    )
    expect(() => parseEnv({ ...valid, VAPID_PRIVATE_KEY: 'priv' })).toThrow('VAPID_PRIVATE_KEY')
    expect(() => parseEnv({ ...valid, CRON_SECRET: 'pendek' })).toThrow('CRON_SECRET')
    expect(parseEnv({ ...valid, CRON_SECRET: 'c'.repeat(32) }).CRON_SECRET).toHaveLength(32)
  })
})

describe('parseEnv: demo', () => {
  it('DEMO_MODE mati secara default dan bisa dinyalakan', () => {
    expect(parseEnv(valid).DEMO_MODE).toBeFalsy()
    expect(parseEnv({ ...valid, DEMO_MODE: 'true' }).DEMO_MODE).toBe(true)
  })
})

describe('parseEnv', () => {
  it('menerima konfigurasi valid', () => {
    expect(parseEnv(valid).NEXT_PUBLIC_APP_URL).toBe('http://localhost:3000')
  })

  it('menolak secret pendek dan hanya menyebut nama variabel, bukan nilainya', () => {
    const secret = 'pendek-rahasia'
    expect(() => parseEnv({ ...valid, BETTER_AUTH_SECRET: secret })).toThrow(
      'Konfigurasi environment tidak valid: BETTER_AUTH_SECRET',
    )
    try {
      parseEnv({ ...valid, BETTER_AUTH_SECRET: secret })
    } catch (e) {
      expect(String(e)).not.toContain(secret)
    }
  })

  it('melaporkan semua variabel yang hilang', () => {
    expect(() => parseEnv({})).toThrow(/BETTER_AUTH_SECRET.*NEXT_PUBLIC_APP_URL/)
  })
})

describe('mode mock vs database', () => {
  it('USE_MOCK_DATA default false dan wajib DATABASE_URL', () => {
    expect(parseEnv(valid).USE_MOCK_DATA).toBe(false)
    const tanpaDb = withoutDb()
    expect(() => parseEnv(tanpaDb)).toThrow('DATABASE_URL')
  })

  it('mode mock tidak butuh DATABASE_URL', () => {
    const tanpaDb = withoutDb()
    expect(parseEnv({ ...tanpaDb, USE_MOCK_DATA: 'true' }).USE_MOCK_DATA).toBe(true)
  })

  it('nilai kosong dianggap tidak diisi', () => {
    const env = parseEnv({
      ...valid,
      USE_MOCK_DATA: 'true',
      DATABASE_URL: '',
      GOOGLE_CLIENT_ID: '',
    })
    expect(env.DATABASE_URL).toBeUndefined()
    expect(env.GOOGLE_CLIENT_ID).toBeUndefined()
  })
})

describe('login Google opsional', () => {
  it('menerima keduanya, atau tidak sama sekali', () => {
    expect(
      parseEnv({ ...valid, GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b' }).GOOGLE_CLIENT_ID,
    ).toBe('a')
    expect(parseEnv(valid).GOOGLE_CLIENT_ID).toBeUndefined()
  })

  it('menolak bila hanya salah satu terisi', () => {
    expect(() => parseEnv({ ...valid, GOOGLE_CLIENT_ID: 'a' })).toThrow('GOOGLE_CLIENT_ID')
  })
})

describe('getEnv', () => {
  it('membaca process.env dan menyimpan hasilnya', async () => {
    vi.resetModules()
    for (const [k, v] of Object.entries(valid)) vi.stubEnv(k, v)
    const mod = await import('./env')
    const first = mod.getEnv()
    vi.stubEnv('DATABASE_URL', 'bukan-url')
    expect(mod.getEnv()).toBe(first)
    expect(typeof getEnv).toBe('function')
  })
})
