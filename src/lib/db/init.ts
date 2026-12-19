import { randomBytes, randomUUID } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { z } from 'zod'
import type { Queryable } from './migrate'

export const initSchema = z.object({
  churchName: z.string().trim().min(2).max(120),
  branchName: z.string().trim().min(2).max(80).default('Pusat'),
  adminName: z.string().trim().min(2).max(80),
  adminEmail: z.email().max(254),
})
export type InitInput = z.input<typeof initSchema>

/** Kata sandi acak untuk Admin Gereja pertama; hanya ditampilkan sekali dan sebaiknya segera diganti. */
export const generatePassword = () => randomBytes(18).toString('base64url')

/**
 * Menyiapkan instalasi BARU: satu gereja, satu cabang, satu Admin Gereja. Menolak berjalan bila sudah ada gereja,
 * jadi tidak bisa menimpa data asli. Tanpa data demo.
 */
export async function initChurch(
  db: Queryable,
  input: InitInput,
  password = generatePassword(),
): Promise<{ status: 'ok'; password: string } | { status: 'exists' }> {
  const v = initSchema.parse(input)
  const existing = await db.query('SELECT 1 FROM churches LIMIT 1')
  if (existing.rows.length > 0) return { status: 'exists' }

  const churchId = randomUUID()
  const userId = randomUUID()
  const hash = await hashPassword(password)
  await db.query('INSERT INTO churches (id, name, tagline, setup_step) VALUES ($1, $2, $3, 0)', [
    churchId,
    v.churchName,
    '',
  ])
  await db.query('INSERT INTO branches (id, church_id, name) VALUES ($1, $2, $3)', [
    randomUUID(),
    churchId,
    v.branchName,
  ])
  await db.query(
    `INSERT INTO "user" ("id", "name", "email", "emailVerified", "mustChangePassword", "updatedAt")
     VALUES ($1, $2, $3, true, true, now())`, // sandi acak ini sementara: wajib diganti saat masuk pertama (D-70)
    [userId, v.adminName, v.adminEmail.toLowerCase()],
  )
  await db.query(
    `INSERT INTO "account" ("id", "accountId", "providerId", "userId", "password", "updatedAt")
     VALUES ($1, $2, 'credential', $3, $4, now())`,
    [`${userId}-credential`, userId, userId, hash],
  )
  await db.query(
    `INSERT INTO user_roles (user_id, role, branch_id) VALUES ($1, 'church_admin', NULL)`,
    [userId],
  )
  return { status: 'ok', password }
}
