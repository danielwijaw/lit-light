import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { verifyPassword } from 'better-auth/crypto'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { generatePassword, initChurch } from './init'

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
beforeAll(async () => {
  db = await createMigratedTestDb()
})
afterAll(() => db.close())

const input = {
  churchName: 'GKI Contoh',
  adminName: 'Budi',
  adminEmail: 'Budi@Gereja.Example',
}

describe('initChurch', () => {
  it('membuat gereja, cabang, dan Admin Gereja lintas cabang yang bisa masuk; menolak kedua kali', async () => {
    const r = await initChurch(db.pool, input, 'sandi-uji-panjang-1')
    expect(r).toEqual({ status: 'ok', password: 'sandi-uji-panjang-1' })
    const roles = await db.pool.query('SELECT role, branch_id FROM user_roles')
    expect(roles.rows).toEqual([{ role: 'church_admin', branch_id: null }])
    expect((await db.pool.query('SELECT setup_step FROM churches')).rows).toEqual([
      { setup_step: 0 },
    ])
    const branches = await db.pool.query('SELECT name FROM branches')
    expect(branches.rows).toEqual([{ name: 'Pusat' }])
    const acc = await db.pool.query(
      `SELECT a.password, u.email FROM "account" a JOIN "user" u ON u.id = a."userId"`,
    )
    expect(acc.rows[0].email).toBe('budi@gereja.example')
    expect(
      await verifyPassword({ hash: String(acc.rows[0].password), password: 'sandi-uji-panjang-1' }),
    ).toBe(true)

    expect(await initChurch(db.pool, input)).toEqual({ status: 'exists' })
    expect((await db.pool.query('SELECT 1 FROM churches')).rows).toHaveLength(1)
  })

  it('input tidak valid ditolak; kata sandi acak cukup panjang dan unik', async () => {
    await expect(initChurch(db.pool, { ...input, adminEmail: 'bukan-email' })).rejects.toThrow()
    expect(generatePassword().length).toBeGreaterThanOrEqual(24)
    expect(generatePassword()).not.toBe(generatePassword())
  })
})
