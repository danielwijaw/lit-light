import { betterAuth } from 'better-auth'
import { getAuthTables } from 'better-auth/db'
import { PGliteDialect } from 'kysely'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { seedDemo } from '@/lib/db/seed'
import { DEMO_ADMIN } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { authOptions } from './auth'

vi.mock('@/lib/db/client', () => ({ getPool: () => ({}) }))

const env = {
  USE_MOCK_DATA: false,
  DATABASE_URL: 'postgresql://u:p@host.example/db',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
}

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>

// Konfigurasi asli kita, hanya driver yang diganti ke PGlite (Pool Neon tidak bisa tersambung ke memori).
const makeAuth = (pglite: Db['pglite']) =>
  betterAuth({
    ...authOptions(env),
    database: { dialect: new PGliteDialect({ pglite }), type: 'postgres' as const },
  })

let db: Db
let auth: ReturnType<typeof makeAuth>

beforeAll(async () => {
  db = await createMigratedTestDb()
  await seedDemo(db.pool, { withAdmin: true })
  auth = makeAuth(db.pglite)
})
afterAll(() => db.close())

describe('skema hasil migrasi vs yang dibutuhkan Better Auth', () => {
  it('setiap tabel punya tepat kolom yang diharapkan', async () => {
    const expected = getAuthTables(authOptions(env))
    for (const table of Object.values(expected)) {
      const cols = await db.pool.query(
        "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name = $1",
        [table.modelName],
      )
      const want = ['id', ...Object.entries(table.fields).map(([k, f]) => f.fieldName ?? k)].sort()
      expect(cols.rows.map((r) => r.column_name).sort(), table.modelName).toEqual(want)
    }
  })
})

describe('login mode database (Better Auth asli + skema migrasi + akun hasil seed)', () => {
  it('admin demo masuk, sesi tersimpan di tabel session, dan sesi terbaca dari cookie', async () => {
    const res = await auth.api.signInEmail({
      body: { email: DEMO_ADMIN.email, password: DEMO_ADMIN.password },
      returnHeaders: true,
    })
    expect(res.response.user.email).toBe(DEMO_ADMIN.email)

    const sessions = await db.pool.query('SELECT count(*)::int AS n FROM "session"')
    expect(sessions.rows[0].n).toBe(1)

    const cookie = res.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ')
    const session = await auth.api.getSession({ headers: new Headers({ cookie }) })
    expect(session?.user.name).toBe(DEMO_ADMIN.name)
  })

  it('password salah ditolak dan tidak membuat sesi baru', async () => {
    const before = (await db.pool.query('SELECT count(*)::int AS n FROM "session"')).rows[0].n
    await expect(
      auth.api.signInEmail({ body: { email: DEMO_ADMIN.email, password: 'salah-salah-salah' } }),
    ).rejects.toThrow()
    expect((await db.pool.query('SELECT count(*)::int AS n FROM "session"')).rows[0].n).toBe(before)
  })

  it('pendaftaran publik tetap ditutup dan tidak menambah pengguna', async () => {
    const res = await auth.handler(
      new Request('http://localhost:3000/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({
          email: 'baru@x.test',
          password: 'password-panjang-1',
          name: 'Baru',
        }),
      }),
    )
    expect(res.status).toBeGreaterThanOrEqual(400)
    const users = await db.pool.query('SELECT count(*)::int AS n FROM "user"')
    expect(users.rows[0].n).toBe(2) // admin + sekretaris demo, tidak bertambah
  })
})
