import { betterAuth } from 'better-auth'
import { PGliteDialect } from 'kysely'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { seedDemo } from '@/lib/db/seed'
import { DEMO_ADMIN, DEMO_SECRETARY } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'

const holder = vi.hoisted(() => ({ pool: undefined as unknown, auth: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))
vi.mock('@/lib/auth/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/auth/auth')>()),
  getAuth: () => holder.auth,
}))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
  await seedDemo(db.pool, { withAdmin: true })
})
afterAll(() => db.close())
beforeEach(async () => {
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  // Konfigurasi asli kita, hanya driver yang diganti ke PGlite.
  const { authOptions } = await import('@/lib/auth/auth')
  const { getEnv } = await import('@/lib/env')
  holder.auth = betterAuth({
    ...authOptions(getEnv()),
    database: { dialect: new PGliteDialect({ pglite: db.pglite }), type: 'postgres' as const },
  })
})

const api = () =>
  (holder.auth as ReturnType<typeof betterAuth>).api as never as {
    signInUsername(a: { body: { username: string; password: string } }): Promise<{
      user: { id: string; mustChangePassword: boolean; disabledAt: string | null }
    }>
  }

describe('akun pengurus di Postgres sungguhan', () => {
  it('membuat akun: bisa masuk dengan nama pengguna, wajib ganti sandi, tercatat di daftar', async () => {
    const t = await import('./staff-accounts')
    const r = await t.createStaffAccount({ name: 'Sari Dewi', username: 'sari' })
    if (r.status !== 'ok') throw new Error('gagal membuat')
    const res = await api().signInUsername({ body: { username: 'SARI', password: r.password } })
    expect(res.user).toMatchObject({ id: r.userId, mustChangePassword: true })

    const row = (
      await db.pool.query(
        `SELECT username, email, "mustChangePassword", "disabledAt" FROM "user" WHERE id = $1`,
        [r.userId],
      )
    ).rows[0]
    expect(row).toMatchObject({
      username: 'sari',
      email: 'sari@pengurus.litlight.invalid',
      mustChangePassword: true,
      disabledAt: null,
    })
    const { listStaff } = await import('./grants')
    expect((await listStaff()).find((s) => s.userId === r.userId)).toMatchObject({
      username: 'sari',
      disabled: false,
      mustChangePassword: true,
    })
  })

  it('nama pengguna kembar ditolak (batas unik database ikut menjaga)', async () => {
    const t = await import('./staff-accounts')
    expect(await t.createStaffAccount({ name: 'X', username: 'admin' })).toEqual({
      status: 'username_taken',
    })
    const a = await t.createStaffAccount({ name: 'A', username: 'kembar' })
    expect(a.status).toBe('ok')
    expect(await t.createStaffAccount({ name: 'B', username: 'kembar' })).toEqual({
      status: 'username_taken',
    })
  })

  it('reset sandi: sandi lama mati, sesi dicabut, wajib ganti lagi', async () => {
    const t = await import('./staff-accounts')
    const made = await t.createStaffAccount({ name: 'Rini', username: 'rini' })
    if (made.status !== 'ok') throw new Error('gagal membuat')
    await api().signInUsername({ body: { username: 'rini', password: made.password } })
    const sessions = () =>
      db.pool.query('SELECT count(*)::int AS n FROM "session" WHERE "userId" = $1', [made.userId])
    expect((await sessions()).rows[0]!.n).toBe(1)

    const reset = await t.resetStaffPassword(made.userId)
    if (reset.status !== 'ok') throw new Error('gagal reset')
    expect((await sessions()).rows[0]!.n).toBe(0)
    await expect(
      api().signInUsername({ body: { username: 'rini', password: made.password } }),
    ).rejects.toThrow()
    const res = await api().signInUsername({ body: { username: 'rini', password: reset.password } })
    expect(res.user.mustChangePassword).toBe(true)
  })

  it('nonaktifkan: sesi dicabut, penanda tersimpan, admin terakhir dan diri sendiri terlindungi', async () => {
    const t = await import('./staff-accounts')
    const res = await api().signInUsername({
      body: { username: DEMO_SECRETARY.username, password: DEMO_SECRETARY.password },
    })
    expect(await t.setStaffDisabled(DEMO_SECRETARY.id, true, DEMO_ADMIN.id)).toBe('ok')
    const after = await db.pool.query(`SELECT "disabledAt" FROM "user" WHERE id = $1`, [
      DEMO_SECRETARY.id,
    ])
    expect(after.rows[0]!.disabledAt).not.toBeNull()
    expect(
      (await db.pool.query('SELECT 1 FROM "session" WHERE "userId" = $1', [res.user.id])).rows,
    ).toHaveLength(0)

    expect(await t.setStaffDisabled(DEMO_ADMIN.id, true, DEMO_ADMIN.id)).toBe('self')
    expect(await t.setStaffDisabled(DEMO_ADMIN.id, true, 'orang-lain')).toBe('last_admin')
    expect(await t.setStaffDisabled(DEMO_SECRETARY.id, false, DEMO_ADMIN.id)).toBe('ok')
    expect(await t.resetStaffPassword('tidak-ada')).toEqual({ status: 'no_user' })
  })
})
