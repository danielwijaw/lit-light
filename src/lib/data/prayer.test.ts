import { afterEach, describe, expect, it, vi } from 'vitest'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./prayer')
}
afterEach(() => vi.unstubAllEnvs())
const input = { body: 'Doa', name: null, wa: '', shareInBulletin: false, consent: true as const }
const T0 = new Date('2026-12-17T03:00:00Z')

describe('permohonan doa (mode mock)', () => {
  it('simpan, daftar terlama dulu, ubah status, hapus; cabang lain tak terlihat', async () => {
    const d = await load()
    expect(await d.createPrayer('b1', input, T0)).toBe('ok')
    await d.createPrayer('b1', { ...input, body: 'Kedua' }, new Date(T0.getTime() + 1000))
    await d.createPrayer('b2', input, T0)
    const list = await d.listOpenPrayer('b1')
    expect(list.map((p) => p.body)).toEqual(['Doa', 'Kedua'])
    expect(list[0]).not.toHaveProperty('branchId')
    expect(await d.setPrayerStatus('b1', list[0].id, 'didoakan')).toBe(true)
    expect(await d.setPrayerStatus('b2', list[0].id, 'ditutup')).toBe(false)
    expect(await d.setPrayerStatus('b1', list[0].id, 'ditutup')).toBe(true)
    expect((await d.listOpenPrayer('b1')).map((p) => p.body)).toEqual(['Kedua'])
    expect(await d.deletePrayer('b2', list[1].id)).toBe(false)
    expect(await d.deletePrayer('b1', list[1].id)).toBe(true)
    expect(await d.deletePrayer('b1', list[1].id)).toBe(false)
  })
  it('throttle per cabang; hapus otomatis: terbuka 12 bulan, ditutup dipercepat 90 hari', async () => {
    const d = await load()
    for (let i = 0; i < 10; i++) expect(await d.createPrayer('b1', input, T0)).toBe('ok')
    expect(await d.createPrayer('b1', input, T0)).toBe('throttled')
    expect(await d.createPrayer('b1', input, new Date(T0.getTime() + 61_000))).toBe('ok')
    const [first] = await d.listOpenPrayer('b1')
    await d.setPrayerStatus('b1', first.id, 'ditutup', T0)
    const day = 86_400_000
    expect(await d.purgeExpiredPrayer(new Date(T0.getTime() + 89 * day))).toBe(0)
    expect(await d.purgeExpiredPrayer(new Date(T0.getTime() + 91 * day))).toBe(1)
    expect(await d.purgeExpiredPrayer(new Date('2028-01-01T00:00:00Z'))).toBe(10)
  })
  it('pokok doa warta: hanya yang berizin + bertulis pengurus + belum ditutup; isi asli tak pernah keluar', async () => {
    const d = await load()
    await d.createPrayer(
      'b1',
      { ...input, body: 'Rahasia sakit kanker Pak Budi', shareInBulletin: true },
      T0,
    )
    await d.createPrayer('b1', { ...input, body: 'Tanpa izin' }, new Date(T0.getTime() + 1000))
    await d.createPrayer('b1', { ...input, shareInBulletin: true }, new Date(T0.getTime() + 2000))
    const list = await d.listOpenPrayer('b1')
    const [a, b, c] = list
    expect(a.bulletinText).toBeNull()
    expect(await d.listBulletinPrayers('b1')).toEqual([])
    expect(await d.setBulletinText('b1', a.id, 'Kesembuhan bagi seorang jemaat')).toBe(true)
    expect(await d.setBulletinText('b1', b.id, 'Tak berizin')).toBe(false)
    expect(await d.setBulletinText('b2', c.id, 'Cabang lain')).toBe(false)
    await d.setBulletinText('b1', c.id, 'Pelayanan anak')
    expect(await d.listBulletinPrayers('b1')).toEqual([
      'Kesembuhan bagi seorang jemaat',
      'Pelayanan anak',
    ])
    expect(JSON.stringify(await d.listBulletinPrayers('b1'))).not.toContain('kanker')
    expect(await d.listBulletinPrayers('b1', 1)).toHaveLength(1)
    await d.setPrayerStatus('b1', a.id, 'ditutup', T0)
    expect(await d.listBulletinPrayers('b1')).toEqual(['Pelayanan anak'])
    await d.setBulletinText('b1', c.id, null)
    expect(await d.listBulletinPrayers('b1')).toEqual([])
    expect(await d.listBulletinPrayers('b2')).toEqual([])
  })
})
