import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { parseQris } from '@/lib/giving/qris'
import { resetDemo } from './demo-reset'
import { seedDemo } from './seed'

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db
beforeAll(async () => {
  db = await createMigratedTestDb()
})
afterAll(() => db.close())

const count = async (table: string) =>
  Number((await db.pool.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n)

describe('resetDemo + seed lengkap', () => {
  it('mengisi semua modul dengan data contoh', async () => {
    await resetDemo(db.pool, new Date('2026-12-20T03:00:00Z'))
    const filled = [
      'churches',
      'branches',
      'user_roles',
      'members',
      'households',
      'relationships',
      'consents',
      'member_branches',
      'komsel',
      'events',
      'weeks',
      'devotionals',
      'sermons',
      'announcements',
      'guests',
      'prayer_requests',
      'ministry_roles',
      'ministry_assignments',
      'ministry_swaps',
      'blockouts',
      'devices',
      'service_types',
      'service_requests',
      'finance_categories',
      'finance_transactions',
      'finance_periods',
      'finance_public_summaries',
      'giving_channels',
      'giving_proposals',
      'giving_qris',
      'giving_qris_proposals',
      'pages',
      'staff_notifications',
      'audit_log',
      'letter_templates',
      'church_welcome',
      'job_runs',
    ]
    for (const t of filled) expect(await count(t), t).toBeGreaterThan(0)
    expect(await count('members')).toBeGreaterThanOrEqual(35)
    const roles = (await db.pool.query('SELECT DISTINCT role FROM user_roles ORDER BY role')).rows
    expect(roles.map((r) => r.role)).toEqual(['church_admin', 'pastor', 'secretary', 'treasurer'])
  })

  it('QRIS demo lolos pemeriksaan CRC', async () => {
    const { payload } = (await db.pool.query('SELECT payload FROM giving_qris')).rows[0]
    expect(parseQris(String(payload)).ok).toBe(true)
  })

  it('reset kedua mengosongkan lalu mengisi ulang tanpa menumpuk, dan menyisakan migrasi', async () => {
    const before = [
      await count('members'),
      await count('events'),
      await count('finance_transactions'),
    ]
    await db.pool.query(`INSERT INTO guests (branch_id, nickname, consent_at, purge_after)
      VALUES ('00000000-0000-4000-8000-0000000000b1', 'Sisa', now(), now())`)
    await resetDemo(db.pool)
    expect([
      await count('members'),
      await count('events'),
      await count('finance_transactions'),
    ]).toEqual(before)
    expect((await db.pool.query(`SELECT 1 FROM guests WHERE nickname = 'Sisa'`)).rows).toHaveLength(
      0,
    )
    expect(await count('schema_migrations')).toBeGreaterThan(30)
    expect(await count('churches')).toBe(1)
  })

  it('seed lengkap menolak database yang sudah berisi jemaat', async () => {
    await expect(seedDemo(db.pool, { withAdmin: true, full: true })).rejects.toThrow(/dikosongkan/)
  })

  it('seed lengkap tanpa admin ditolak', async () => {
    await expect(seedDemo(db.pool, { withAdmin: false, full: true })).rejects.toThrow(/admin/)
  })
})

describe('resetDemo: kegagalan', () => {
  it('gagal di tengah → transaksi dibatalkan, data lama utuh', async () => {
    const before = await count('members')
    const failing = {
      query: db.pool.query,
      connect: async () => {
        const c = await db.pool.connect()
        return {
          release: c.release,
          query: async (sql: string, params?: unknown[]) => {
            if (sql.includes('job_runs')) throw new Error('boom')
            return c.query(sql, params)
          },
        }
      },
    }
    await expect(resetDemo(failing)).rejects.toThrow('boom')
    expect(await count('members')).toBe(before)
  })
})
