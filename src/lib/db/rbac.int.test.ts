import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { can } from '@/lib/auth/permissions'
import { DEMO_ADMIN, DEMO_BRANCHES, DEMO_SECRETARY } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
  await seedDemo(db.pool, { withAdmin: true })
})
afterAll(() => db.close())

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

const PUSAT = DEMO_BRANCHES[0].id
const TIMUR = DEMO_BRANCHES[1].id

describe('peran per cabang di Postgres sungguhan', () => {
  it('grant hasil seed terbaca dan can() membatasi per cabang', async () => {
    const { getGrants } = await import('@/lib/data/grants')
    const admin = { grants: await getGrants(DEMO_ADMIN.id) }
    const sekretaris = { grants: await getGrants(DEMO_SECRETARY.id) }

    expect(can(admin, 'audit.read', null)).toBe(true)
    expect(can(sekretaris, 'member.write', PUSAT)).toBe(true)
    expect(can(sekretaris, 'member.write', TIMUR)).toBe(false)
    expect(can(sekretaris, 'audit.read', null)).toBe(false)
  })

  it('seed dua kali tidak menggandakan peran', async () => {
    await seedDemo(db.pool, { withAdmin: true })
    const n = await db.pool.query('SELECT count(*)::int AS n FROM user_roles')
    expect(n.rows[0].n).toBe(2)
  })

  it('aturan skema: admin lintas cabang, peran lain wajib satu cabang, tanpa duplikat, peran valid', async () => {
    const insert = (role: string, branch: string | null, user = DEMO_SECRETARY.id) =>
      db.pool.query('INSERT INTO user_roles (user_id, role, branch_id) VALUES ($1, $2, $3)', [
        user,
        role,
        branch,
      ])

    await expect(insert('church_admin', PUSAT)).rejects.toThrow() // admin tidak boleh terikat cabang
    await expect(insert('secretary', null)).rejects.toThrow() // peran lain wajib punya cabang
    await expect(insert('secretary', PUSAT)).rejects.toThrow() // duplikat
    await expect(insert('church_admin', null, DEMO_ADMIN.id)).rejects.toThrow() // duplikat lintas-cabang (NULL)
    await expect(insert('superuser', PUSAT)).rejects.toThrow() // peran tak dikenal
    await expect(insert('treasurer', TIMUR)).resolves.toBeDefined() // peran lain di cabang lain boleh
  })

  it('menghapus akun menghapus perannya', async () => {
    await db.pool.query(
      `INSERT INTO "user" ("id","name","email","emailVerified","updatedAt") VALUES ('tmp','T','t@x.test',true,now())`,
    )
    await db.pool.query(
      `INSERT INTO user_roles (user_id, role, branch_id) VALUES ('tmp','pastor',$1)`,
      [PUSAT],
    )
    await db.pool.query(`DELETE FROM "user" WHERE id = 'tmp'`)
    const n = await db.pool.query(`SELECT count(*)::int AS n FROM user_roles WHERE user_id = 'tmp'`)
    expect(n.rows[0].n).toBe(0)
  })
})

describe('audit log append-only di Postgres sungguhan', () => {
  it('menyimpan dan membaca terbaru dulu, termasuk rincian JSON', async () => {
    const { recordAudit, listAudit } = await import('@/lib/data/audit')
    await recordAudit({ actorUserId: DEMO_ADMIN.id, action: 'auth.login' })
    await recordAudit({
      actorUserId: DEMO_SECRETARY.id,
      action: 'authz.denied',
      targetType: 'permission',
      targetId: 'finance.write',
      branchId: PUSAT,
      details: { alasan: 'izin kurang' },
    })
    const rows = await listAudit(10)
    expect(rows.map((r) => r.action)).toEqual(['authz.denied', 'auth.login'])
    expect(rows[0]).toMatchObject({ branchId: PUSAT, targetId: 'finance.write' })
    const stored = await db.pool.query(
      `SELECT details FROM audit_log WHERE action = 'authz.denied'`,
    )
    expect(stored.rows[0].details).toEqual({ alasan: 'izin kurang' })
  })

  it('UPDATE, DELETE, dan TRUNCATE ditolak', async () => {
    await expect(db.pool.query(`UPDATE audit_log SET action = 'x.y'`)).rejects.toThrow(
      'append-only',
    )
    await expect(db.pool.query('DELETE FROM audit_log')).rejects.toThrow('append-only')
    await expect(db.pool.query('TRUNCATE audit_log')).rejects.toThrow('append-only')
    const n = await db.pool.query('SELECT count(*)::int AS n FROM audit_log')
    expect(n.rows[0].n).toBeGreaterThanOrEqual(2)
  })

  it('jejak tetap ada setelah akun pelaku dihapus', async () => {
    await db.pool.query(
      `INSERT INTO "user" ("id","name","email","emailVerified","updatedAt") VALUES ('gone','G','g@x.test',true,now())`,
    )
    const { recordAudit } = await import('@/lib/data/audit')
    await recordAudit({ actorUserId: 'gone', action: 'member.update' })
    await db.pool.query(`DELETE FROM "user" WHERE id = 'gone'`)
    const n = await db.pool.query(
      `SELECT count(*)::int AS n FROM audit_log WHERE actor_user_id = 'gone'`,
    )
    expect(n.rows[0].n).toBe(1)
  })
})
