import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { seedDemo } from '@/lib/db/seed'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const B = DEMO_BRANCHES[0].id
const T0 = new Date('2026-12-17T03:00:00Z')

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  await db.pool.query('DELETE FROM service_requests')
  await db.pool.query('DELETE FROM service_types')
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

const type = {
  name: 'Penyerahan Anak',
  description: 'd',
  leadDays: 0,
  checklist: [],
  questions: ['Nama ayah dan ibu'],
  kind: 'anak' as const,
}
const input = {
  applicantName: 'Orang Tua',
  wa: '6281234567890',
  details: '',
  answers: [{ q: 'Nama ayah dan ibu', a: 'A dan B' }],
  preferredDate: null,
  child: { name: 'Eka Putra', bornOn: '2024-03-09' },
}

describe('anak dari pengajuan di Postgres sungguhan', () => {
  it('jenis anak dan data anak tersimpan; pasangan nama + tanggal lahir wajib berpasangan', async () => {
    const sv = await import('./services')
    expect(await sv.createType(B, type)).toBe('ok')
    const [t] = await sv.listTypes(B)
    expect(t!.kind).toBe('anak')
    await sv.createRequest(B, t!.id, input, T0)
    expect((await sv.listRequests(B))[0]!.child).toEqual(input.child)
    await expect(
      db.pool.query(
        `UPDATE service_requests SET child_name = NULL WHERE child_born_on IS NOT NULL`,
      ),
    ).rejects.toThrow()
  })

  it('pratinjau → tambah anak serumah + parent_of → kedua kali dilewati', async () => {
    const [sv, sc, fam, mem] = await Promise.all([
      import('./services'),
      import('./service-child'),
      import('./family'),
      import('./members'),
    ])
    await sv.createType(B, type)
    const [t] = await sv.listTypes(B)
    await sv.createRequest(B, t!.id, input, T0)
    const [req] = await sv.listRequests(B)
    const made = await mem.createMember(B, {
      fullName: 'Orang Tua Uji',
      nickname: '',
      sex: null,
      birthDay: null,
      birthMonth: null,
      birthYear: null,
      wa: null,
      lifeStatus: 'hidup',
      baptizedOn: null,
      sidiOn: null,
      marriedOn: null,
      branchStatus: 'tetap',
      household: { mode: 'new', name: 'Keluarga Uji', address: '' },
    })
    if (!made.ok) throw new Error('gagal')
    const parent = (await mem.getMember(B, made.id))!
    await sv.linkRequestMember(B, req!.id, parent.id)
    await sv.setRequestStatus(B, req!.id, 'diverifikasi', null, T0)
    await sv.setRequestStatus(B, req!.id, 'dijadwalkan', '2027-01-10', T0)
    expect((await sc.childPreview(B, req!.id)).state).toBe('not_done')
    await sv.setRequestStatus(B, req!.id, 'selesai', null, T0)

    expect((await sc.childPreview(B, req!.id)).state).toBe('ready')
    expect(await sc.addChildFromRequest(B, req!.id)).toBe('ok')
    const kids = (await fam.getFamily(B, parent.id)).children
    const eka = kids.find((k) => k.fullName === 'Eka Putra')!
    expect(eka.subtype).toBe('kandung')
    const child = await mem.getMember(B, eka.personId)
    expect(child).toMatchObject({ birthYear: 2024, birthMonth: 3, birthDay: 9, wa: '' })
    expect(child!.household!.id).toBe(parent.household!.id)

    expect(await sc.addChildFromRequest(B, req!.id)).toBe('exists')
    expect(
      (await fam.getFamily(B, parent.id)).children.filter((k) => k.fullName === 'Eka Putra'),
    ).toHaveLength(1)
    expect(await sv.applyCompletion(B, req!.id)).toBe('none')
  })
})
