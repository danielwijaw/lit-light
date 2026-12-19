import { loginKeyHash } from '../auth/login-key.ts'
import { generateTempPassword } from '../auth/passwords.ts'
import { hashPassword } from 'better-auth/crypto'
import type { Queryable } from './migrate.ts'

export type ResetAdminResult =
  { status: 'ok'; password: string } | { status: 'not_found' | 'no_admin' | 'ambiguous' }

/**
 * Jalan darurat (D-70): Admin Gereja terakhir lupa sandi. Butuh akses server, jadi bukan celah dari web.
 * Hanya akun pemegang Admin Gereja yang bisa direset. Sandi sementara baru, wajib diganti saat masuk, akun
 * diaktifkan kembali, semua sesi dan kunci percobaan masuknya dibuang. Tercatat di audit tanpa data pribadi.
 */
export async function resetAdminPassword(
  db: Queryable,
  identifier: string | undefined,
  password = generateTempPassword(),
): Promise<ResetAdminResult> {
  const wanted = identifier?.trim().toLowerCase()
  const admins = (
    await db.query(
      `SELECT DISTINCT u.id, u.username, u.email FROM "user" u
         JOIN user_roles r ON r.user_id = u.id AND r.role = 'church_admin'
        WHERE $1::text IS NULL OR lower(u.username) = $1 OR lower(u.email) = $1`,
      [wanted ?? null],
    )
  ).rows
  if (admins.length === 0) {
    if (!wanted) return { status: 'no_admin' }
    return { status: 'not_found' }
  }
  if (admins.length > 1) return { status: 'ambiguous' }

  const admin = admins[0]
  const id = String(admin.id)
  const hash = await hashPassword(password)
  const updated = await db.query(
    `UPDATE "account" SET "password" = $2, "updatedAt" = now()
      WHERE "userId" = $1 AND "providerId" = 'credential' RETURNING "id"`,
    [id, hash],
  )
  if (updated.rows.length === 0) {
    await db.query(
      `INSERT INTO "account" ("id", "accountId", "providerId", "userId", "password", "updatedAt")
       VALUES ($1, $2, 'credential', $2, $3, now())`,
      [`${id}-credential`, id, hash],
    )
  }
  await db.query(
    `UPDATE "user" SET "mustChangePassword" = true, "disabledAt" = NULL, "updatedAt" = now() WHERE "id" = $1`,
    [id],
  )
  await db.query('DELETE FROM "session" WHERE "userId" = $1', [id])
  const keys = [admin.username, admin.email].filter(Boolean).map((v) => loginKeyHash(String(v)))
  await db.query('DELETE FROM login_attempts WHERE key_hash = ANY($1::text[])', [keys])
  await db.query(
    `INSERT INTO audit_log (actor_user_id, action, target_type, target_id, details)
     VALUES (NULL, 'staff.password_reset_cli', 'user', $1, '{}'::jsonb)`,
    [id],
  )
  return { status: 'ok', password }
}
