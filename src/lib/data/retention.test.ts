import { afterEach, describe, expect, it, vi } from 'vitest'

async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries({
    BETTER_AUTH_SECRET: 'x'.repeat(32),
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    USE_MOCK_DATA: 'true',
  }))
    vi.stubEnv(k, v)
  const d = await import('./retention')
  d.resetMockRetention()
  return d
}
afterEach(() => vi.unstubAllEnvs())

describe('retensi (mock)', () => {
  it('bawaan bila belum diatur; simpan per cabang', async () => {
    const d = await load()
    expect((await d.getRetention('b1')).guestMonths).toBe(12)
    const v = {
      guestMonths: 3,
      prayerClosedDays: 7,
      prayerOpenMonths: 4,
      requestClosedDays: 20,
      requestOpenMonths: 5,
    }
    await d.saveRetention('b1', v)
    expect(await d.getRetention('b1')).toEqual(v)
    expect((await d.getRetention('b2')).guestMonths).toBe(12)
  })

  it('kartu tamu baru memakai masa simpan cabang', async () => {
    const d = await load()
    const g = await import('./guests')
    g.resetMockGuests()
    await d.saveRetention('b1', {
      guestMonths: 1,
      prayerClosedDays: 90,
      prayerOpenMonths: 12,
      requestClosedDays: 90,
      requestOpenMonths: 12,
    })
    const t0 = new Date('2026-01-01T00:00:00Z')
    await g.createGuest(
      'b1',
      { nickname: 'A', wa: '', companions: '', interests: [], consent: true },
      t0,
    )
    expect(await g.purgeExpiredGuests(new Date('2026-01-20T00:00:00Z'))).toBe(0)
    expect(await g.purgeExpiredGuests(new Date('2026-02-02T00:00:00Z'))).toBe(1)
  })
})
