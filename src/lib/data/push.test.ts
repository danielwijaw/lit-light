import { afterEach, describe, expect, it, vi } from 'vitest'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./push')
}
afterEach(() => vi.unstubAllEnvs())
const sub = (n: number, topics: ('renungan' | 'pengumuman')[] = ['renungan']) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
  keys: { p256dh: 'p', auth: 'a' },
  topics,
})
const T0 = new Date('2026-12-17T03:00:00Z')

describe('langganan push (mode mock)', () => {
  it('simpan, perbarui topik lewat endpoint yang sama, saring per topik & cabang, hapus', async () => {
    const d = await load()
    expect(await d.upsertSubscription('b1', sub(1), T0)).toBe('ok')
    await d.upsertSubscription('b1', sub(2, ['pengumuman']), T0)
    await d.upsertSubscription('b2', sub(3), T0)
    expect((await d.listSubscriptions('b1', 'renungan')).map((s) => s.endpoint)).toEqual([
      'https://fcm.googleapis.com/fcm/send/1',
    ])
    await d.upsertSubscription('b1', sub(1, ['pengumuman']), T0)
    expect(await d.listSubscriptions('b1', 'renungan')).toEqual([])
    expect((await d.listSubscriptions('b1', 'pengumuman')).length).toBe(2)
    expect(await d.removeSubscription(sub(1).endpoint)).toBe(true)
    expect(await d.removeSubscription(sub(1).endpoint)).toBe(false)
  })
  it('throttle langganan baru per cabang; yang sudah ada tetap boleh diperbarui', async () => {
    const d = await load()
    for (let i = 0; i < 30; i++) await d.upsertSubscription('b1', sub(i), T0)
    expect(await d.upsertSubscription('b1', sub(99), T0)).toBe('throttled')
    expect(await d.upsertSubscription('b1', sub(5, ['pengumuman']), T0)).toBe('ok')
    expect(await d.upsertSubscription('b1', sub(99), new Date(T0.getTime() + 61_000))).toBe('ok')
  })
  it('klaim pengiriman sekali; bisa dilepas', async () => {
    const d = await load()
    expect(await d.claimDispatch('renungan', 'r1')).toBe(true)
    expect(await d.claimDispatch('renungan', 'r1')).toBe(false)
    expect(await d.claimDispatch('pengumuman', 'r1')).toBe(true)
    await d.releaseDispatch('renungan', 'r1')
    expect(await d.claimDispatch('renungan', 'r1')).toBe(true)
  })
})
