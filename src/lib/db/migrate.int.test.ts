import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, MIGRATIONS_DIR } from '../../../tests/helpers/test-db'
import { runMigrations } from './migrate'

type Db = Awaited<ReturnType<typeof createTestDb>>
let db: Db
beforeAll(async () => {
  db = await createTestDb()
})
afterAll(() => db.close())

const tables = async () =>
  (
    await db.pool.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1",
    )
  ).rows.map((r) => r.table_name)

describe('migrasi pada Postgres sungguhan (PGlite)', () => {
  it('menerapkan semua migrasi, lalu tidak mengulang', async () => {
    const first = await runMigrations(db.pool, MIGRATIONS_DIR)
    expect(first).toEqual([
      '001_auth.sql',
      '002_church.sql',
      '003_rbac_audit.sql',
      '004_weeks.sql',
      '005_guests.sql',
      '006_events.sql',
      '007_pages.sql',
      '008_members.sql',
      '009_family.sql',
      '010_member_erasure.sql',
      '011_member_archive.sql',
      '012_devotionals.sql',
      '013_prayer_requests.sql',
      '014_announcements.sql',
      '015_sermons.sql',
      '016_push.sql',
      '017_ministry.sql',
      '018_devices.sql',
      '019_roster_swaps_push.sql',
      '020_service_requests.sql',
      '021_service_request_links.sql',
      '022_prayer_bulletin_text.sql',
      '023_finance.sql',
      '024_giving.sql',
      '025_giving_qris.sql',
      '026_retention.sql',
      '027_church_profile.sql',
      '028_komsel.sql',
      '029_devotional_prayer.sql',
      '030_church_setup.sql',
      '031_media.sql',
      '032_giving_summary_photo.sql',
      '033_staff_accounts.sql',
      '034_staff_notifications.sql',
      '035_service_child.sql',
      '036_devotional_image.sql',
      '037_media_cleanup.sql',
      '038_letter_templates.sql',
      '039_branch_location.sql',
    ])
    expect(await tables()).toEqual(
      expect.arrayContaining([
        'user',
        'session',
        'account',
        'twoFactor',
        'rateLimit',
        'churches',
        'service_times',
        'branches',
        'user_roles',
        'audit_log',
      ]),
    )
    expect(await runMigrations(db.pool, MIGRATIONS_DIR)).toEqual([])
  })

  it('migrasi yang gagal di-rollback seluruhnya dan tidak tercatat', async () => {
    const fresh = await createTestDb()
    const dir = await mkdtemp(path.join(tmpdir(), 'mig-int-'))
    try {
      await writeFile(
        path.join(dir, '001_bad.sql'),
        'CREATE TABLE sementara (id int); SELECT * FROM tidak_ada;',
      )
      await expect(runMigrations(fresh.pool, dir)).rejects.toThrow('Migrasi 001_bad.sql gagal')
      const left = await fresh.pool.query("SELECT to_regclass('public.sementara') AS t")
      expect(left.rows[0].t).toBeNull()
      expect(
        (await fresh.pool.query('SELECT count(*)::int AS n FROM schema_migrations')).rows[0].n,
      ).toBe(0)
    } finally {
      await rm(dir, { recursive: true, force: true })
      await fresh.close()
    }
  })
})
