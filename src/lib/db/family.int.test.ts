import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { memberFromForm } from '@/lib/members/schema'
import { relationFromForm, type RelationInput } from '@/lib/members/family'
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

const rel = (o: Record<string, string>): RelationInput => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  const r = relationFromForm(f)
  if (!r.success) throw new Error('masukan tes tidak sah')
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

async function people() {
  const m = await import('@/lib/data/members')
  const make = async (
    fullName: string,
    extra: Record<string, string> = {},
    branch: string = PUSAT,
  ) => {
    const fd = new FormData()
    for (const [k, v] of Object.entries({ fullName, ...extra })) fd.set(k, v)
    const r = memberFromForm(fd)
    if (!r.success) throw new Error('tidak sah')
    const c = await m.createMember(branch, r.data)
    if (!c.ok) throw new Error('gagal')
    return c.id
  }
  return { make }
}

describe('keluarga & persetujuan di Postgres sungguhan', () => {
  it('menurunkan keluarga dua generasi, menolak lingkaran dan ganda', async () => {
    const f = await import('@/lib/data/family')
    const { make } = await people()
    const [kakek, ayah, ibu, anak, adik, cucu] = await Promise.all(
      ['Kakek', 'Ayah', 'Ibu', 'Anak', 'Adik', 'Cucu'].map((n) => make(n)),
    )
    expect(
      await f.addRelation(PUSAT, ayah, rel({ kind: 'parent', other: kakek, subtype: 'kandung' })),
    ).toBe('ok')
    expect(
      await f.addRelation(PUSAT, ayah, rel({ kind: 'child', other: anak, subtype: 'kandung' })),
    ).toBe('ok')
    expect(
      await f.addRelation(PUSAT, adik, rel({ kind: 'parent', other: ayah, subtype: 'tiri' })),
    ).toBe('ok')
    expect(
      await f.addRelation(PUSAT, anak, rel({ kind: 'child', other: cucu, subtype: 'kandung' })),
    ).toBe('ok')
    expect(
      await f.addRelation(
        PUSAT,
        ibu,
        rel({ kind: 'spouse', other: ayah, subtype: 'menikah', marriedOn: '2000-01-02' }),
      ),
    ).toBe('ok')
    expect(
      await f.addRelation(PUSAT, ayah, rel({ kind: 'spouse', other: ibu, subtype: 'cerai' })),
    ).toBe('duplicate')
    expect(
      await f.addRelation(PUSAT, ayah, rel({ kind: 'parent', other: kakek, subtype: 'angkat' })),
    ).toBe('duplicate')
    expect(
      await f.addRelation(PUSAT, kakek, rel({ kind: 'parent', other: cucu, subtype: 'kandung' })),
    ).toBe('cycle')
    expect(
      await f.addRelation(PUSAT, ayah, rel({ kind: 'child', other: ayah, subtype: 'kandung' })),
    ).toBe('cycle')

    const a = await f.getFamily(PUSAT, anak)
    expect(a.parents.map((p) => p.fullName)).toEqual(['Ayah'])
    expect(a.siblings.map((s) => s.fullName)).toEqual(['Adik'])
    expect(a.grandparents.map((s) => s.fullName)).toEqual(['Kakek'])
    expect(a.children.map((s) => s.fullName)).toEqual(['Cucu'])
    const y = await f.getFamily(PUSAT, ayah)
    expect(y.spouses).toMatchObject([
      { fullName: 'Ibu', subtype: 'menikah', marriedOn: '2000-01-02' },
    ])
    expect(y.grandchildren.map((s) => s.fullName)).toEqual(['Cucu'])
    expect(await f.removeRelation(PUSAT, anak, a.parents[0].edgeId)).toBe(true)
    expect((await f.getFamily(PUSAT, anak)).parents).toEqual([])
  })
  it('batas cabang: kerabat cabang lain tidak tampil dan tidak bisa ditautkan', async () => {
    const f = await import('@/lib/data/family')
    const { make } = await people()
    const lokal = await make('Lokal')
    const asing = await make('Di Timur', {}, TIMUR)
    expect(
      await f.addRelation(PUSAT, lokal, rel({ kind: 'parent', other: asing, subtype: 'kandung' })),
    ).toBe('not_found')
    expect((await f.listLinkOptions(PUSAT, lokal)).map((o) => o.fullName)).toEqual([])
    expect(await f.listLinkOptions(TIMUR, asing)).toEqual([])
    // relasi yang ada di basis data tetapi menyangkut orang di luar cabang disembunyikan
    await db.pool.query(
      `INSERT INTO relationships (person_a, person_b, type, subtype) VALUES ($1, $2, 'parent_of', 'kandung')`,
      [asing, lokal],
    )
    expect((await f.getFamily(PUSAT, lokal)).parents).toEqual([])
    expect(await f.removeRelation(TIMUR, lokal, 'x')).toBe(false)
  })
  it('persetujuan: dewasa sendiri, anak lewat wali tertaut, ganda ditolak, tarik, riwayat', async () => {
    const f = await import('@/lib/data/family')
    const { make } = await people()
    const ayah = await make('Ayah', { birthYear: '1980' })
    const anak = await make('Anak', { birthYear: String(NOW.getUTCFullYear() - 6) })
    const orang = await make('Orang Lain', { birthYear: '1975' })
    const c = (purpose: 'warta' | 'foto', grantedBy: string | null) => ({
      purpose,
      method: 'form' as const,
      grantedBy,
    })
    expect(await f.grantConsent(PUSAT, anak, c('foto', null), 'u1', NOW)).toBe('wali_wajib')
    expect(await f.grantConsent(PUSAT, anak, c('foto', ayah), 'u1', NOW)).toBe('bukan_wali')
    await f.addRelation(PUSAT, anak, rel({ kind: 'parent', other: ayah, subtype: 'wali' }))
    expect(await f.grantConsent(PUSAT, anak, c('foto', orang), 'u1', NOW)).toBe('bukan_wali')
    expect(await f.grantConsent(PUSAT, anak, c('foto', ayah), 'u1', NOW)).toBe('ok')
    expect(await f.grantConsent(PUSAT, anak, c('foto', ayah), 'u1', NOW)).toBe('already')
    expect(await f.grantConsent(PUSAT, ayah, c('warta', null), 'u1', NOW)).toBe('ok')
    expect(await f.grantConsent(PUSAT, ayah, c('foto', anak), 'u1', NOW)).toBe('dewasa_sendiri')
    expect(await f.grantConsent(TIMUR, ayah, c('foto', null), 'u1', NOW)).toBe('not_found')

    const [only] = await f.listConsents(PUSAT, anak)
    expect(only).toMatchObject({
      purpose: 'foto',
      method: 'form',
      grantedByName: 'Ayah',
      withdrawnAt: null,
    })
    expect(await f.withdrawConsent(TIMUR, anak, only.id)).toBe(false)
    expect(await f.withdrawConsent(PUSAT, ayah, only.id)).toBe(false)
    expect(await f.withdrawConsent(PUSAT, anak, only.id, new Date('2026-12-18T00:00:00Z'))).toBe(
      true,
    )
    expect(await f.withdrawConsent(PUSAT, anak, only.id)).toBe(false)
    expect(
      await f.grantConsent(PUSAT, anak, c('foto', ayah), 'u1', new Date('2026-12-19T00:00:00Z')),
    ).toBe('ok')
    expect(await f.listConsents(PUSAT, anak)).toHaveLength(2)
    expect(await f.listConsents(TIMUR, anak)).toEqual([])
  })
  it('batasan skema: relasi ke diri sendiri, pasangan terbalik, subtipe tak cocok, tarik sebelum diberi', async () => {
    const { make } = await people()
    const a = await make('A')
    const b = await make('B')
    const [lo, hi] = a < b ? [a, b] : [b, a]
    const q = (sql: string) => db.pool.query(sql)
    await expect(
      q(
        `INSERT INTO relationships (person_a, person_b, type, subtype) VALUES ('${a}', '${a}', 'parent_of', 'kandung')`,
      ),
    ).rejects.toThrow()
    await expect(
      q(
        `INSERT INTO relationships (person_a, person_b, type, subtype) VALUES ('${hi}', '${lo}', 'spouse_of', 'menikah')`,
      ),
    ).rejects.toThrow()
    await expect(
      q(
        `INSERT INTO relationships (person_a, person_b, type, subtype) VALUES ('${a}', '${b}', 'parent_of', 'menikah')`,
      ),
    ).rejects.toThrow()
    await expect(
      q(
        `INSERT INTO consents (member_id, purpose, method, recorded_by) VALUES ('${a}', 'rahasia', 'lisan', 'u')`,
      ),
    ).rejects.toThrow()
    await expect(
      q(
        `INSERT INTO consents (member_id, purpose, method, recorded_by, granted_at, withdrawn_at) VALUES ('${a}', 'foto', 'lisan', 'u', now(), now() - interval '1 day')`,
      ),
    ).rejects.toThrow()
  })
})
