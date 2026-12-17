import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { relationFromForm, type RelationInput } from '@/lib/members/family'
import { memberFromForm } from '@/lib/members/schema'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db
const PUSAT = DEMO_BRANCHES[0].id
const TIMUR = DEMO_BRANCHES[1].id
const NOW = new Date('2026-12-17T03:00:00Z')

const validInput = () => {
  const fd = new FormData()
  fd.set('fullName', 'Coba Ubah')
  const r = memberFromForm(fd)
  if (!r.success) throw new Error('tidak sah')
  return r.data
}

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())

beforeEach(async () => {
  for (const t of [
    'consents',
    'relationships',
    'member_branches',
    'members',
    'households',
    'churches',
  ])
    await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

async function setup() {
  const m = await import('@/lib/data/members')
  const f = await import('@/lib/data/family')
  const e = await import('@/lib/data/erasure')
  const make = async (o: Record<string, string>) => {
    const fd = new FormData()
    for (const [k, v] of Object.entries(o)) fd.set(k, v)
    const r = memberFromForm(fd)
    if (!r.success) throw new Error('tidak sah')
    const c = await m.createMember(PUSAT, r.data)
    if (!c.ok) throw new Error('gagal')
    return c.id
  }
  const rel = (o: Record<string, string>): RelationInput => {
    const fd = new FormData()
    for (const [k, v] of Object.entries(o)) fd.set(k, v)
    const r = relationFromForm(fd)
    if (!r.success) throw new Error('tidak sah')
    return r.data
  }
  return { m, f, e, make, rel }
}

describe('anonimkan & hapus di Postgres sungguhan', () => {
  it('anonimkan: data pribadi hilang, statistik tersisa, persetujuan ditarik, rumah tangga bersih, tanggal nikah hilang', async () => {
    const { m, f, e, make, rel } = await setup()
    const ayah = await make({
      fullName: 'Ayah Rahasia',
      nickname: 'Yah',
      sex: 'L',
      birthDay: '5',
      birthMonth: '6',
      birthYear: '1980',
      wa: '0812-3456-7890',
      baptizedOn: '2000-01-01',
      hh: 'new',
      hhName: 'Keluarga R',
      hhAddress: 'Jl. Rahasia 1',
    })
    const ibu = await make({ fullName: 'Ibu R' })
    await f.addRelation(
      PUSAT,
      ayah,
      rel({ kind: 'spouse', other: ibu, subtype: 'menikah', marriedOn: '2005-05-05' }),
    )
    await f.grantConsent(
      PUSAT,
      ayah,
      { purpose: 'foto', method: 'lisan', grantedBy: null },
      'u1',
      NOW,
    )

    expect(await e.anonymizeSubject(PUSAT, ayah, NOW)).toBe('ok')
    const row = (await m.getMember(PUSAT, ayah))!
    expect(row).toMatchObject({
      fullName: 'Anggota anonim',
      nickname: '',
      wa: '',
      birthDay: null,
      birthMonth: null,
      birthYear: 1980,
      sex: 'L',
      baptizedOn: null,
      household: null,
      lifeStatus: 'hidup',
    })
    expect(row.anonymizedAt).toBe(NOW.toISOString())
    expect((await db.pool.query('SELECT count(*)::int AS n FROM households')).rows[0].n).toBe(0)
    expect(
      (await db.pool.query('SELECT married_on FROM relationships')).rows[0].married_on,
    ).toBeNull()
    expect((await f.listConsents(PUSAT, ayah))[0].withdrawnAt).toBeTruthy()
    // jejak PII tidak tersisa di baris mana pun
    const dump = JSON.stringify(
      (await db.pool.query('SELECT * FROM members WHERE id = $1', [ayah])).rows,
    )
    for (const pii of ['Rahasia', 'Yah', '62812', 'Jl. Rahasia']) expect(dump).not.toContain(pii)
    expect(await e.anonymizeSubject(PUSAT, ayah, NOW)).toBe('already')
    expect(await m.updateMember(PUSAT, ayah, validInput())).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await m.searchMembers(PUSAT, 'rahasia')).toEqual([])
  })
  it('rumah tangga yang masih berpenghuni tidak dihapus saat salah satu anggota dianonimkan', async () => {
    const { m, e, make } = await setup()
    const a = await make({
      fullName: 'A',
      hh: 'new',
      hhName: 'Keluarga Bersama',
      hhAddress: 'Jl. Bersama',
    })
    const hid = (await m.getMember(PUSAT, a))!.household!.id
    const b = await make({ fullName: 'B', hh: hid })
    await e.anonymizeSubject(PUSAT, a, NOW)
    expect((await m.getMember(PUSAT, b))?.household).toMatchObject({
      name: 'Keluarga Bersama',
      address: 'Jl. Bersama',
    })
    await e.eraseSubject(PUSAT, b)
    expect((await db.pool.query('SELECT count(*)::int AS n FROM households')).rows[0].n).toBe(0)
  })
  it('hapus permanen: baris, hubungan, persetujuan hilang (cascade); orang lain utuh', async () => {
    const { m, f, e, make, rel } = await setup()
    const ayah = await make({ fullName: 'Ayah', birthYear: '1980' })
    const anak = await make({ fullName: 'Anak', birthYear: '2018' })
    await f.addRelation(PUSAT, anak, rel({ kind: 'parent', other: ayah, subtype: 'kandung' }))
    await f.grantConsent(
      PUSAT,
      anak,
      { purpose: 'foto', method: 'form', grantedBy: ayah },
      'u1',
      NOW,
    )
    expect(await e.eraseSubject(PUSAT, ayah)).toBe('ok')
    expect(await m.getMember(PUSAT, ayah)).toBeNull()
    expect((await db.pool.query('SELECT count(*)::int AS n FROM relationships')).rows[0].n).toBe(0)
    expect((await f.listConsents(PUSAT, anak))[0].grantedByName).toBeNull()
    expect(await m.getMember(PUSAT, anak)).toMatchObject({ fullName: 'Anak' })
    expect(await e.eraseSubject(PUSAT, ayah)).toBe('not_found')
  })
  it('batas cabang: cabang lain not_found; anggota dua cabang dianonimkan/dihapus di semua cabang', async () => {
    const { m, e, make } = await setup()
    const a = await make({ fullName: 'Dua Cabang', birthYear: '1985' })
    const b = await make({ fullName: 'Dua Cabang Lagi' })
    expect(await e.anonymizeSubject(TIMUR, a)).toBe('not_found')
    expect(await e.eraseSubject(TIMUR, a)).toBe('not_found')
    for (const id of [a, b])
      await db.pool.query(
        `INSERT INTO member_branches (member_id, branch_id, status) VALUES ($1, $2, 'simpatisan')`,
        [id, TIMUR],
      )
    expect(await e.anonymizeSubject(PUSAT, a)).toBe('ok')
    expect(await m.getMember(TIMUR, a)).toMatchObject({
      fullName: 'Anggota anonim',
      birthYear: 1985,
    })
    expect(await e.eraseSubject(PUSAT, b)).toBe('ok')
    expect(await m.getMember(TIMUR, b)).toBeNull()
    expect(
      (
        await db.pool.query('SELECT count(*)::int AS n FROM member_branches WHERE member_id = $1', [
          b,
        ])
      ).rows[0].n,
    ).toBe(0)
  })
})
