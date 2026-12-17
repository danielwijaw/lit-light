import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/server', () => ({ connection: vi.fn(async () => {}) }))
const getPrimaryBranchId = vi.fn()
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: () => getPrimaryBranchId() }))

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'https://gereja.example',
  USE_MOCK_DATA: 'true',
}
async function load(extra: Record<string, string> = {}) {
  vi.resetModules()
  for (const [k, v] of Object.entries({ ...base, ...extra })) vi.stubEnv(k, v)
  const actions = await import('./actions')
  const data = await import('@/lib/data/push')
  data.resetMockPush()
  return { actions, data }
}
beforeEach(() => getPrimaryBranchId.mockReset().mockResolvedValue('b1'))
afterEach(() => vi.unstubAllEnvs())

const good = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  keys: { p256dh: 'BNc-_abc', auth: 'tBHI_abc' },
  topics: ['renungan'],
}

describe('saveSubscriptionAction', () => {
  it('menyimpan langganan sah; menolak isian asing; tanpa cabang; ramai', async () => {
    const { actions, data } = await load()
    expect(await actions.saveSubscriptionAction(good)).toEqual({ ok: true })
    expect((await data.listSubscriptions('b1', 'renungan')).length).toBe(1)
    expect(
      await actions.saveSubscriptionAction({ ...good, endpoint: 'https://evil.example/x' }),
    ).toEqual({ ok: false, error: 'isian' })
    expect(await actions.saveSubscriptionAction('bukan objek')).toEqual({
      ok: false,
      error: 'isian',
    })
    getPrimaryBranchId.mockResolvedValue(null)
    expect(await actions.saveSubscriptionAction(good)).toEqual({ ok: false, error: 'layanan' })
    getPrimaryBranchId.mockResolvedValue('b1')
    for (let i = 0; i < 30; i++)
      await actions.saveSubscriptionAction({
        ...good,
        endpoint: `https://fcm.googleapis.com/fcm/send/${i}`,
      })
    expect(
      await actions.saveSubscriptionAction({
        ...good,
        endpoint: 'https://fcm.googleapis.com/fcm/send/baru',
      }),
    ).toEqual({ ok: false, error: 'ramai' })
  })
})

describe('removeSubscriptionAction', () => {
  it('menghapus; selalu ok untuk endpoint apa pun; menolak bukan string', async () => {
    const { actions, data } = await load()
    await actions.saveSubscriptionAction(good)
    expect(await actions.removeSubscriptionAction(good.endpoint)).toEqual({ ok: true })
    expect(await data.listSubscriptions('b1', 'renungan')).toEqual([])
    expect(await actions.removeSubscriptionAction('https://fcm.googleapis.com/tidak-ada')).toEqual({
      ok: true,
    })
    expect(await actions.removeSubscriptionAction(42)).toEqual({ ok: false, error: 'isian' })
    expect(await actions.removeSubscriptionAction('x'.repeat(501))).toEqual({
      ok: false,
      error: 'isian',
    })
  })
})

describe('halaman /notifikasi', () => {
  it('tanpa kunci VAPID: pesan belum aktif; dengan kunci: formulir pilihan (render server = belum didukung)', async () => {
    await load()
    const { NotifikasiContent } = await import('@/components/NotifikasiContent')
    const off = renderToStaticMarkup(await NotifikasiContent())
    expect(off).toContain('belum diaktifkan')
    expect(off).toContain('Pasang di layar utama')
    expect(off).toContain('tidak pernah tentang persembahan')
    await load({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv' })
    const { NotifikasiContent: On } = await import('@/components/NotifikasiContent')
    expect(renderToStaticMarkup(await On())).toContain('belum mendukung notifikasi')
  })
})
