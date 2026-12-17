import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GuestInput } from '@/lib/guests/schema'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./guests')
}
afterEach(() => vi.unstubAllEnvs())

const input = (n = 'Budi'): GuestInput => ({
  nickname: n,
  wa: '628123456789',
  companions: '',
  interests: ['komsel'],
  consent: true,
})
const NOW = new Date('2026-12-20T03:00:00Z')

describe('guests (mode mock)', () => {
  it('menyimpan, mendaftar per cabang, dan mengubah status', async () => {
    const g = await load()
    expect(await g.createGuest('b1', input(), NOW)).toBe('ok')
    await g.createGuest('b2', input('Lain'), NOW)
    const rows = await g.listGuests('b1')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      nickname: 'Budi',
      status: 'baru',
      contactedAt: null,
      wa: '628123456789',
    })
    expect(rows[0]).not.toHaveProperty('branchId')

    expect(await g.setGuestStatus('b1', rows[0].id, 'dihubungi', NOW)).toBe(true)
    // tamu cabang lain tidak bisa diubah dari cabang ini
    expect(await g.setGuestStatus('b2', rows[0].id, 'selesai')).toBe(false)
    const after = (await g.listGuests('b1'))[0]
    expect(after.status).toBe('dihubungi')
    expect(after.contactedAt).toBe(NOW.toISOString())

    // contactedAt tidak tertimpa saat status berubah lagi
    await g.setGuestStatus('b1', rows[0].id, 'dihubungi', new Date('2026-12-25T00:00:00Z'))
    await g.setGuestStatus('b1', rows[0].id, 'selesai')
    expect((await g.listGuests('b1'))[0].contactedAt).toBe(NOW.toISOString())
  })

  it('membatasi laju per cabang, lalu longgar setelah semenit', async () => {
    const g = await load()
    for (let i = 0; i < 10; i++) expect(await g.createGuest('b1', input(`T${i}`), NOW)).toBe('ok')
    expect(await g.createGuest('b1', input('Banjir'), NOW)).toBe('throttled')
    expect(await g.createGuest('b2', input(), NOW)).toBe('ok')
    expect(await g.createGuest('b1', input('Nanti'), new Date(NOW.getTime() + 61_000))).toBe('ok')
  })

  it('menghapus kartu yang lewat 12 bulan', async () => {
    const g = await load()
    await g.createGuest('b1', input(), NOW)
    expect(await g.purgeExpiredGuests(new Date('2027-12-19T00:00:00Z'))).toBe(0)
    expect(await g.purgeExpiredGuests(new Date('2027-12-21T00:00:00Z'))).toBe(1)
    expect(await g.listGuests('b1')).toEqual([])
  })

  it('resetMockGuests mengosongkan', async () => {
    const g = await load()
    await g.createGuest('b1', input(), NOW)
    g.resetMockGuests()
    expect(await g.listGuests('b1')).toEqual([])
  })
})
