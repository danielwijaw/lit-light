import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const sendNotification = vi.fn()
vi.mock('web-push', () => ({
  sendNotification: (...a: unknown[]) => sendNotification(...a),
}))

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'https://gereja.example',
  USE_MOCK_DATA: 'true',
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'pub',
  VAPID_PRIVATE_KEY: 'priv',
}
async function load(extra: Record<string, string> = {}) {
  vi.resetModules()
  for (const [k, v] of Object.entries({ ...base, ...extra })) vi.stubEnv(k, v)
  const send = await import('./send')
  const data = await import('@/lib/data/push')
  data.resetMockPush()
  return { send, data }
}
const MORNING = new Date('2026-12-17T00:00:00Z') // 07.00 WIB
const NIGHT = new Date('2026-12-17T15:00:00Z') // 22.00 WIB
const payload = { title: 'T', body: 'B', url: '/x', tag: 't' }
const sub = (n: number) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
  keys: { p256dh: 'p', auth: 'a' },
  topics: ['renungan' as const],
})

beforeEach(() => sendNotification.mockReset().mockResolvedValue({}))
afterEach(() => vi.unstubAllEnvs())

describe('pushConfig', () => {
  it('butuh kedua kunci dan kontak https/mailto', async () => {
    expect((await load()).send.pushConfig()).toMatchObject({
      publicKey: 'pub',
      subject: 'https://gereja.example',
    })
    expect((await load({ VAPID_SUBJECT: 'mailto:a@b.id' })).send.pushConfig()?.subject).toBe(
      'mailto:a@b.id',
    )
    expect(
      (
        await load({ NEXT_PUBLIC_APP_URL: 'http://localhost:3000', VAPID_SUBJECT: '' })
      ).send.pushConfig(),
    ).toBeNull()
    vi.resetModules()
    vi.unstubAllEnvs()
    for (const [k, v] of Object.entries({
      ...base,
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: '',
      VAPID_PRIVATE_KEY: '',
    }))
      vi.stubEnv(k, v)
    expect((await import('./send')).pushConfig()).toBeNull()
  })
})

describe('notifyTopic', () => {
  const args = { branchId: 'b1', topic: 'renungan' as const, ref: 'r1', payload }

  it('nonaktif tanpa kunci; jam tenang tidak mengirim dan tidak mengklaim', async () => {
    vi.resetModules()
    vi.unstubAllEnvs()
    for (const [k, v] of Object.entries({
      ...base,
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: '',
      VAPID_PRIVATE_KEY: '',
    }))
      vi.stubEnv(k, v)
    const off = await import('./send')
    expect(await off.notifyTopic({ ...args, now: MORNING })).toEqual({ status: 'disabled' })
    const { send, data } = await load()
    await data.upsertSubscription('b1', sub(1))
    expect(await send.notifyTopic({ ...args, now: NIGHT })).toEqual({ status: 'quiet' })
    expect(sendNotification).not.toHaveBeenCalled()
    expect(await data.claimDispatch('renungan', 'r1')).toBe(true)
  })
  it('kirim ke semua pelanggan topik itu; muatan JSON; sekali per ref', async () => {
    const { send, data } = await load()
    await data.upsertSubscription('b1', sub(1))
    await data.upsertSubscription('b1', sub(2))
    const r = await send.notifyTopic({ ...args, now: MORNING })
    expect(r).toEqual({ status: 'sent', sent: 2, removed: 0, failed: 0 })
    expect(sendNotification).toHaveBeenCalledTimes(2)
    const [target, body, opts] = sendNotification.mock.calls[0]
    expect(target).toEqual({ endpoint: sub(1).endpoint, keys: { p256dh: 'p', auth: 'a' } })
    expect(JSON.parse(body)).toEqual(payload)
    expect(opts.vapidDetails).toEqual({
      subject: 'https://gereja.example',
      publicKey: 'pub',
      privateKey: 'priv',
    })
    expect(await send.notifyTopic({ ...args, now: MORNING })).toEqual({ status: 'duplicate' })
  })
  it('tanpa pelanggan → empty; 404/410 membuang langganan; gagal lain dihitung', async () => {
    const { send, data } = await load()
    expect(await send.notifyTopic({ ...args, now: MORNING })).toEqual({ status: 'empty' })
    for (const n of [1, 2, 3]) await data.upsertSubscription('b1', sub(n))
    sendNotification
      .mockRejectedValueOnce(Object.assign(new Error('gone'), { statusCode: 410 }))
      .mockRejectedValueOnce(Object.assign(new Error('x'), { statusCode: 404 }))
      .mockResolvedValueOnce({})
    expect(await send.notifyTopic({ ...args, ref: 'r2', now: MORNING })).toEqual({
      status: 'sent',
      sent: 1,
      removed: 2,
      failed: 0,
    })
    expect((await data.listSubscriptions('b1', 'renungan')).length).toBe(1)
  })
  it('semua gagal sementara → klaim dilepas agar bisa dicoba lagi', async () => {
    const { send, data } = await load()
    await data.upsertSubscription('b1', sub(1))
    sendNotification.mockRejectedValue(Object.assign(new Error('x'), { statusCode: 500 }))
    expect(await send.notifyTopic({ ...args, now: MORNING })).toEqual({
      status: 'sent',
      sent: 0,
      removed: 0,
      failed: 1,
    })
    sendNotification.mockResolvedValue({})
    expect(await send.notifyTopic({ ...args, now: MORNING })).toMatchObject({
      status: 'sent',
      sent: 1,
    })
  })
})
