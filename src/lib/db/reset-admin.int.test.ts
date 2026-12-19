import { verifyPassword } from 'better-auth/crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loginKeyHash } from '../auth/login-key'
import { DEMO_ADMIN, DEMO_SECRETARY } from '../mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { resetAdminPassword } from './reset-admin'
import { seedDemo } from './seed'

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
beforeAll(async () => {
  db = await createMigratedTestDb()
})
afterAll(() => db.close())

describe('resetAdminPassword (db:reset-admin)', () => {
  it('database tanpa Admin Gereja → no_admin; nama tak dikenal → not_found', async () => {
    expect(await resetAdminPassword(db.pool, undefined)).toEqual({ status: 'no_admin' })
    expect(await resetAdminPassword(db.pool, 'siapa')).toEqual({ status: 'not_found' })
  })

  it('mereset satu-satunya Admin Gereja: sandi baru, wajib ganti, aktif lagi, sesi dan kunci dibuang, tercatat', async () => {
    await seedDemo(db.pool, { withAdmin: true })
    await db.pool.query(`UPDATE "user" SET "disabledAt" = now() WHERE id = $1`, [DEMO_ADMIN.id])
    await db.pool.query(
      `INSERT INTO "session" ("id","expiresAt","token","updatedAt","userId")
       VALUES ('s1', now() + interval '1 day', 't1', now(), $1)`,
      [DEMO_ADMIN.id],
    )
    await db.pool.query('INSERT INTO login_attempts (key_hash) VALUES ($1), ($2)', [
      loginKeyHash(DEMO_ADMIN.username),
      loginKeyHash('orang-lain'),
    ])

    const r = await resetAdminPassword(db.pool, undefined, 'sandi-sementara-uji')
    expect(r).toEqual({ status: 'ok', password: 'sandi-sementara-uji' })

    const user = (
      await db.pool.query(`SELECT "mustChangePassword", "disabledAt" FROM "user" WHERE id = $1`, [
        DEMO_ADMIN.id,
      ])
    ).rows[0]
    expect(user).toMatchObject({ mustChangePassword: true, disabledAt: null })
    const acc = await db.pool.query(
      `SELECT password FROM "account" WHERE "userId" = $1 AND "providerId" = 'credential'`,
      [DEMO_ADMIN.id],
    )
    expect(
      await verifyPassword({
        hash: String(acc.rows[0]!.password),
        password: 'sandi-sementara-uji',
      }),
    ).toBe(true)
    expect((await db.pool.query('SELECT 1 FROM "session"')).rows).toHaveLength(0)
    expect((await db.pool.query('SELECT key_hash FROM login_attempts')).rows).toEqual([
      { key_hash: loginKeyHash('orang-lain') },
    ])
    const audit = await db.pool.query(
      `SELECT actor_user_id, action, target_id, details FROM audit_log WHERE action = 'staff.password_reset_cli'`,
    )
    expect(audit.rows).toEqual([
      {
        actor_user_id: null,
        action: 'staff.password_reset_cli',
        target_id: DEMO_ADMIN.id,
        details: {},
      },
    ])
  })

  it('cocok lewat nama pengguna atau email (huruf besar diabaikan); bukan admin → not_found', async () => {
    expect((await resetAdminPassword(db.pool, 'ADMIN')).status).toBe('ok')
    expect((await resetAdminPassword(db.pool, DEMO_ADMIN.email.toUpperCase())).status).toBe('ok')
    expect(await resetAdminPassword(db.pool, DEMO_SECRETARY.username)).toEqual({
      status: 'not_found',
    })
  })

  it('akun tanpa baris sandi dibuatkan; beberapa admin tanpa penyebutan → ambiguous', async () => {
    await db.pool.query(`DELETE FROM "account" WHERE "userId" = $1`, [DEMO_ADMIN.id])
    expect((await resetAdminPassword(db.pool, 'admin')).status).toBe('ok')
    expect(
      (await db.pool.query(`SELECT 1 FROM "account" WHERE "userId" = $1`, [DEMO_ADMIN.id])).rows,
    ).toHaveLength(1)

    await db.pool.query(
      `INSERT INTO user_roles (user_id, role, branch_id) VALUES ($1, 'church_admin', NULL)`,
      [DEMO_SECRETARY.id],
    )
    expect(await resetAdminPassword(db.pool, undefined)).toEqual({ status: 'ambiguous' })
  })
})
