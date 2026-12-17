import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { memberFromForm } from '@/lib/members/schema'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const PUSAT = DEMO_BRANCHES[0].id
const DATE = '2026-12-20'

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  for (const t of ['ministry_roles', 'churches']) await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

async function setup() {
  const members = await import('@/lib/data/members')
  const family = await import('@/lib/data/family')
  const min = await import('@/lib/data/ministry')
  const roster = await import('@/lib/data/roster')
  const make = async (name: string, extra: Record<string, string> = {}) => {
    const fd = new FormData()
    fd.set('fullName', name)
    for (const [k, v] of Object.entries(extra)) fd.set(k, v)
    const r = memberFromForm(fd)
    if (!r.success) throw new Error('tidak sah')
    const c = await members.createMember(PUSAT, r.data)
    if (!c.ok) throw new Error('gagal')
    return c.id
  }
  await min.createRole(PUSAT, { name: 'Singer', headcount: 5 })
  const [role] = await min.listRoles(PUSAT)
  const put = async (m: string) => {
    await min.addToPool(PUSAT, role.id, m)
    await min.assign(PUSAT, role.id, m, DATE)
  }
  const consent = (m: string, purpose: 'warta' | 'foto' = 'warta', by: string | null = null) =>
    family.grantConsent(PUSAT, m, { purpose, method: 'lisan', grantedBy: by }, 'u1')
  return { members, family, min, roster, make, role, put, consent }
}

describe('petugas publik berizin di Postgres sungguhan', () => {
  it('hanya yang berizin aktif; ditarik/ditolak/ditukar/diarsipkan hilang; consentedMemberIds benar', async () => {
    const t = await setup()
    const [a, b, c, d] = [
      await t.make('Budi Santoso'),
      await t.make('Ani Wijaya', { nickname: 'Ani' }),
      await t.make('Cici Lestari'),
      await t.make('Dedi Pratama'),
    ]
    for (const m of [a, b, c]) await t.put(m)
    await t.min.addToPool(PUSAT, t.role.id, d)
    await t.consent(a)
    await t.consent(b)
    await t.consent(c, 'foto')
    expect([...(await t.family.consentedMemberIds([a, b, c, d], 'warta'))].sort()).toEqual(
      [a, b].sort(),
    )
    expect((await t.family.consentedMemberIds([], 'warta')).size).toBe(0)
    expect(await t.roster.publicRoster(PUSAT, DATE)).toEqual([
      { roleName: 'Singer', names: ['Ani', 'Budi S.'] },
    ])
    expect(await t.roster.publicRoster(PUSAT, '2026-12-27')).toEqual([])
    const ov = await t.roster.rosterOverview(PUSAT, DATE)
    expect(ov[0].people.find((p) => p.memberId === c)).toMatchObject({
      visible: false,
      fullName: 'Cici Lestari',
    })

    const [bc] = (await t.family.listConsents(PUSAT, b)).filter((x) => x.purpose === 'warta')
    await t.family.withdrawConsent(PUSAT, b, bc.id)
    expect((await t.roster.publicRoster(PUSAT, DATE))[0].names).toEqual(['Budi S.'])

    const row = (await t.min.listAssignments(PUSAT, DATE)).find((x) => x.memberId === a)!
    await t.min.respondAssignment(a, row.id, 'declined', '2026-12-17')
    expect(await t.roster.publicRoster(PUSAT, DATE)).toEqual([])
    await t.min.respondAssignment(a, row.id, 'accepted', '2026-12-17')
    expect(await t.roster.publicRoster(PUSAT, DATE)).toHaveLength(1)
    await t.members.archiveMember(PUSAT, a, { on: '2026-12-01', reason: 'pindah' })
    expect(await t.roster.publicRoster(PUSAT, DATE)).toEqual([])
    await t.members.restoreMember(PUSAT, a)
    await t.min.replaceAssignment(PUSAT, row.id, d)
    expect(await t.roster.publicRoster(PUSAT, DATE)).toEqual([])
    await t.consent(d)
    expect(await t.roster.publicRoster(PUSAT, DATE)).toEqual([
      { roleName: 'Singer', names: ['Dedi P.'] },
    ])
    await t.members.anonymizeMember(PUSAT, d)
    expect(await t.roster.publicRoster(PUSAT, DATE)).toEqual([])
  })
  it('anak hanya tampil bila persetujuan dicatat dari wali tertaut', async () => {
    const t = await setup()
    const child = await t.make('Eka Kecil', { birthYear: String(new Date().getUTCFullYear() - 8) })
    await t.put(child)
    expect(await t.consent(child)).toBe('wali_wajib')
    expect(await t.roster.publicRoster(PUSAT, DATE)).toEqual([])
    const parent = await t.make('Fani Besar')
    expect(
      await t.family.addRelation(PUSAT, child, {
        kind: 'parent',
        other: parent,
        subtype: 'kandung',
      }),
    ).toBe('ok')
    expect(await t.consent(child, 'warta', parent)).toBe('ok')
    expect(await t.roster.publicRoster(PUSAT, DATE)).toEqual([
      { roleName: 'Singer', names: ['Eka K.'] },
    ])
  })
})

describe('ulang tahun publik berizin di Postgres sungguhan', () => {
  it('berizin + hidup + aktif; hari dalam minggu; urut tanggal lalu nama; izin ditarik → hilang', async () => {
    const t = await setup()
    const { publicBirthdays } = await import('@/lib/data/birthdays')
    const make = async (name: string, birthDay: string, birthMonth = '5') =>
      t.make(name, { birthDay, birthMonth, birthYear: '1980' })
    const [a, b, c, d] = [
      await make('Budi Santoso', '3'),
      await make('Ani Wijaya', '3'),
      await make('Cici Lestari', '9'),
      await make('Dedi Pratama', '4'),
    ]
    const ut = (m: string) =>
      t.family.grantConsent(
        PUSAT,
        m,
        { purpose: 'ulang_tahun', method: 'lisan', grantedBy: null },
        'u1',
      )
    for (const m of [a, b, c]) await ut(m)
    // d tanpa izin; c jatuh di Minggu 9 Mei
    const W = '2027-05-03'
    expect(await publicBirthdays(PUSAT, W)).toEqual([
      { date: '2027-05-03', names: ['Ani W.', 'Budi S.'] },
      { date: '2027-05-09', names: ['Cici L.'] },
    ])
    expect(await publicBirthdays(PUSAT, '2027-05-10')).toEqual([])
    const [cc] = (await t.family.listConsents(PUSAT, a)).filter((x) => x.purpose === 'ulang_tahun')
    await t.family.withdrawConsent(PUSAT, a, cc.id)
    await t.members.anonymizeMember(PUSAT, b)
    expect(await publicBirthdays(PUSAT, W)).toEqual([{ date: '2027-05-09', names: ['Cici L.'] }])
    expect(d).toBeTruthy()
  })
})
