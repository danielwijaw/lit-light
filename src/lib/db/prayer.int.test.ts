import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const [PUSAT, TIMUR] = [DEMO_BRANCHES[0].id, DEMO_BRANCHES[1].id]
const input = (o = {}) => ({
  body: 'Doakan keluarga saya',
  name: null as string | null,
  wa: '',
  shareInBulletin: false,
  consent: true as const,
  ...o,
})
const T0 = new Date('2026-12-17T03:00:00Z')
const day = 86_400_000

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  for (const t of ['prayer_requests', 'churches']) await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('permohonan doa di Postgres sungguhan', () => {
  it('simpan → daftar (tanpa nama/WA bila kosong) → status → hapus, dibatasi cabang', async () => {
    const d = await import('@/lib/data/prayer')
    expect(
      await d.createPrayer(
        PUSAT,
        input({ name: 'Ani', wa: '6281234567890', shareInBulletin: true }),
        T0,
      ),
    ).toBe('ok')
    await d.createPrayer(PUSAT, input({ body: 'Kedua' }), new Date(T0.getTime() + 1000))
    await d.createPrayer(TIMUR, input({ body: 'Cabang lain' }), T0)
    const list = await d.listOpenPrayer(PUSAT)
    expect(list.map((p) => p.body)).toEqual(['Doakan keluarga saya', 'Kedua'])
    expect(list[0]).toMatchObject({
      name: 'Ani',
      wa: '6281234567890',
      shareInBulletin: true,
      status: 'baru',
    })
    expect(list[1]).toMatchObject({ name: null, wa: '' })
    expect(await d.setPrayerStatus(TIMUR, list[0].id, 'ditutup')).toBe(false)
    expect(await d.setPrayerStatus(PUSAT, list[0].id, 'didoakan')).toBe(true)
    expect(await d.setPrayerStatus(PUSAT, list[0].id, 'ditutup', T0)).toBe(true)
    expect((await d.listOpenPrayer(PUSAT)).map((p) => p.body)).toEqual(['Kedua'])
    expect(await d.deletePrayer(TIMUR, list[1].id)).toBe(false)
    expect(await d.deletePrayer(PUSAT, list[1].id)).toBe(true)
  })

  it('retensi: ditutup dihapus setelah 90 hari, yang terbuka setelah 12 bulan; throttle; batas panjang', async () => {
    const d = await import('@/lib/data/prayer')
    await d.createPrayer(PUSAT, input({ body: 'A' }), T0)
    await d.createPrayer(PUSAT, input({ body: 'B' }), T0)
    const [a] = await d.listOpenPrayer(PUSAT)
    await d.setPrayerStatus(PUSAT, a.id, 'ditutup', T0)
    expect(await d.purgeExpiredPrayer(new Date(T0.getTime() + 89 * day))).toBe(0)
    expect(await d.purgeExpiredPrayer(new Date(T0.getTime() + 91 * day))).toBe(1)
    expect(await d.purgeExpiredPrayer(new Date('2028-01-01T00:00:00Z'))).toBe(1)
    for (let i = 0; i < 10; i++) await d.createPrayer(TIMUR, input(), T0)
    expect(await d.createPrayer(TIMUR, input(), T0)).toBe('throttled')
    await expect(d.createPrayer(PUSAT, input({ body: 'x'.repeat(1001) }), T0)).rejects.toThrow()
  })

  it('pokok doa warta di Postgres: izin + teks pengurus + belum ditutup; tak berizin ditolak', async () => {
    const d = await import('@/lib/data/prayer')
    await d.createPrayer(PUSAT, input({ body: 'Rahasia kanker', shareInBulletin: true }), T0)
    await d.createPrayer(PUSAT, input({ body: 'Tanpa izin' }), new Date(T0.getTime() + 1000))
    const [a, b] = await d.listOpenPrayer(PUSAT)
    expect(a.bulletinText).toBeNull()
    expect(await d.setBulletinText(PUSAT, a.id, 'Kesembuhan seorang jemaat')).toBe(true)
    expect(await d.setBulletinText(PUSAT, b.id, 'x')).toBe(false)
    expect(await d.setBulletinText(TIMUR, a.id, 'x')).toBe(false)
    expect(await d.listBulletinPrayers(PUSAT)).toEqual(['Kesembuhan seorang jemaat'])
    expect((await d.listOpenPrayer(PUSAT))[0].bulletinText).toBe('Kesembuhan seorang jemaat')
    expect(await d.listBulletinPrayers(TIMUR)).toEqual([])
    await d.setPrayerStatus(PUSAT, a.id, 'ditutup', T0)
    expect(await d.listBulletinPrayers(PUSAT)).toEqual([])
  })
})
