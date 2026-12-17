import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const [PUSAT, TIMUR] = [DEMO_BRANCHES[0].id, DEMO_BRANCHES[1].id]
const input = (o = {}) => ({
  kind: 'umum' as 'umum' | 'sukacita' | 'dukacita',
  title: 'Pengumuman',
  body: 'Isi',
  startsOn: '2026-12-10',
  endsOn: '2026-12-20',
  status: 'terbit' as 'draf' | 'terbit',
  familyConsent: false,
  scope: 'branch' as const,
  ...o,
})
const T = '2026-12-17'

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  for (const t of ['announcements', 'churches']) await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('pengumuman di Postgres sungguhan', () => {
  it('buat/ubah/hapus dan baca kembali apa adanya', async () => {
    const d = await import('@/lib/data/announcements')
    const id = await d.createAnnouncement(PUSAT, input({ kind: 'sukacita', familyConsent: true }))
    expect(await d.getAnnouncement(id)).toMatchObject({
      kind: 'sukacita',
      startsOn: '2026-12-10',
      endsOn: '2026-12-20',
      familyConsent: true,
      branchId: PUSAT,
    })
    expect(await d.updateAnnouncement(id, input({ title: 'Ubah', status: 'draf' }))).toBe(true)
    expect(await d.getAnnouncement(id)).toMatchObject({
      title: 'Ubah',
      status: 'draf',
      familyConsent: false,
    })
    expect((await d.listAnnouncements(PUSAT)).map((a) => a.id)).toEqual([id])
    expect(await d.deleteAnnouncement(id)).toBe(true)
    expect(await d.getAnnouncement(id)).toBeNull()
    expect(await d.updateAnnouncement(id, input())).toBe(false)
    expect(await d.deleteAnnouncement(id)).toBe(false)
  })

  it('publik: periode, status, cabang, izin keluarga; DB menolak periode terbalik & jenis asing', async () => {
    const d = await import('@/lib/data/announcements')
    const semua = await d.createAnnouncement(null, input())
    const pusat = await d.createAnnouncement(PUSAT, input({ startsOn: '2026-12-12' }))
    const berizin = await d.createAnnouncement(
      PUSAT,
      input({ kind: 'dukacita', familyConsent: true }),
    )
    const hidden = [
      await d.createAnnouncement(TIMUR, input()),
      await d.createAnnouncement(PUSAT, input({ status: 'draf' })),
      await d.createAnnouncement(PUSAT, input({ endsOn: '2026-12-16' })),
      await d.createAnnouncement(PUSAT, input({ startsOn: '2026-12-18', endsOn: '2026-12-19' })),
      await d.createAnnouncement(PUSAT, input({ kind: 'dukacita' })),
    ]
    const ids = (await d.listActiveAnnouncements(PUSAT, T)).map((a) => a.id)
    expect(ids.sort()).toEqual([semua, pusat, berizin].sort())
    for (const h of hidden) expect(ids).not.toContain(h)
    await expect(
      d.createAnnouncement(PUSAT, input({ startsOn: '2026-12-20', endsOn: '2026-12-10' })),
    ).rejects.toThrow()
    await expect(d.createAnnouncement(PUSAT, input({ kind: 'gosip' as 'umum' }))).rejects.toThrow()
  })
})
