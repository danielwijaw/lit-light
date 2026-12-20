import { hashPassword } from 'better-auth/crypto'
import {
  DEMO_ADMIN,
  DEMO_BRANCHES,
  DEMO_CHURCH,
  DEMO_GRANTS,
  DEMO_KOMSEL,
  DEMO_SECRETARY,
  DEMO_WEEK,
} from '../mock/fixtures.ts'
import { weekStart } from '../weeks/content.ts'
import { seedDemoFull } from './seed-full.ts'
import type { Queryable } from './migrate'

/**
 * Mengisi data demo FIKTIF ke Postgres. Akun admin demo hanya bila diminta eksplisit. Bagian dasar idempotent;
 * `full` (butuh `withAdmin`) menambah data lengkap semua modul dan hanya untuk database yang baru dikosongkan.
 */
export async function seedDemo(db: Queryable, options: { withAdmin: boolean; full?: boolean }) {
  await db.query(
    `INSERT INTO churches (id, name, tagline, city, address, office_hours, office_wa, greeter_name, theme)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, tagline = EXCLUDED.tagline,
       city = EXCLUDED.city, address = EXCLUDED.address, office_hours = EXCLUDED.office_hours,
       office_wa = EXCLUDED.office_wa, greeter_name = EXCLUDED.greeter_name, theme = EXCLUDED.theme`,
    [
      DEMO_CHURCH.id,
      DEMO_CHURCH.name,
      DEMO_CHURCH.tagline,
      DEMO_CHURCH.city,
      DEMO_CHURCH.address,
      DEMO_CHURCH.officeHours,
      DEMO_CHURCH.officeWa,
      DEMO_CHURCH.greeterName,
      DEMO_CHURCH.theme,
    ],
  )
  await db.query('DELETE FROM service_times WHERE church_id = $1', [DEMO_CHURCH.id])
  for (const t of DEMO_CHURCH.serviceTimes) {
    await db.query(
      'INSERT INTO service_times (church_id, day_of_week, start_time, label) VALUES ($1, $2, $3, $4)',
      [DEMO_CHURCH.id, t.dayOfWeek, t.startTime, t.label],
    )
  }

  for (const b of DEMO_BRANCHES) {
    await db.query(
      `INSERT INTO branches (id, church_id, name) VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
      [b.id, DEMO_CHURCH.id, b.name],
    )
  }

  for (const k of DEMO_KOMSEL) {
    await db.query(
      `INSERT INTO komsel (id, branch_id, name, day_of_week, start_time, area, description, leader_nickname, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, day_of_week = EXCLUDED.day_of_week,
         start_time = EXCLUDED.start_time, area = EXCLUDED.area, description = EXCLUDED.description,
         leader_nickname = EXCLUDED.leader_nickname, status = EXCLUDED.status`,
      [
        k.id,
        k.branchId,
        k.name,
        k.dayOfWeek,
        k.startTime,
        k.area,
        k.description,
        k.leaderNickname,
        k.status,
      ],
    )
  }

  // Minggu berjalan, sudah terbit, supaya beranda Minggu Ini langsung terisi.
  const content = JSON.stringify(DEMO_WEEK)
  await db.query(
    `INSERT INTO weeks (branch_id, starts_on, draft, published, published_at)
     VALUES ($1, $2, $3::jsonb, $3::jsonb, now())
     ON CONFLICT (branch_id, starts_on)
     DO UPDATE SET draft = EXCLUDED.draft, published = EXCLUDED.published, published_at = now()`,
    [DEMO_BRANCHES[0].id, weekStart(new Date()), content],
  )

  if (options.full && !options.withAdmin)
    throw new Error('Seed lengkap butuh akun admin demo (withAdmin).')
  if (!options.withAdmin) return
  const passwordHash = await hashPassword(DEMO_ADMIN.password)
  for (const u of [DEMO_ADMIN, DEMO_SECRETARY]) {
    await db.query(
      `INSERT INTO "user" ("id", "name", "email", "username", "emailVerified", "updatedAt")
       VALUES ($1, $2, $3, $4, true, now()) ON CONFLICT ("id") DO NOTHING`,
      [u.id, u.name, u.email, u.username],
    )
    await db.query(
      `INSERT INTO "account" ("id", "accountId", "providerId", "userId", "password", "updatedAt")
       VALUES ($1, $2, 'credential', $3, $4, now()) ON CONFLICT ("id") DO NOTHING`,
      [`${u.id}-credential`, u.id, u.id, passwordHash],
    )
    for (const g of DEMO_GRANTS[u.id]) {
      await db.query(
        `INSERT INTO user_roles (user_id, role, branch_id) VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING`,
        [u.id, g.role, g.branchId],
      )
    }
  }
  if (options.full) await seedDemoFull(db)
}
