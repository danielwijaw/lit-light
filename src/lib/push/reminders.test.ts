import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const sendNotification = vi.fn()
vi.mock('web-push', () => ({ sendNotification: (...a: unknown[]) => sendNotification(...a) }))

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'https://gereja.example',
  USE_MOCK_DATA: 'true',
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'pub',
  VAPID_PRIVATE_KEY: 'priv',
}
const M = '11111111-1111-4111-8111-111111111111'
const MORNING = new Date('2026-12-17T00:00:00Z') // 07.00 WIB, Kamis
const NIGHT = new Date('2026-12-17T15:00:00Z')
const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/1', p256dh: 'p', auth: 'a' }

async function load(extra: Record<string, string> = {}) {
  vi.resetModules()
  for (const [k, v] of Object.entries({ ...base, ...extra })) vi.stubEnv(k, v)
  const r = await import('./reminders')
  const dev = await import('@/lib/data/devices')
  const min = await import('@/lib/data/ministry')
  const push = await import('@/lib/data/push')
  dev.resetMockDevices()
  min.resetMockMinistry()
  push.resetMockPush()
  await min.createRole('b1', { name: 'Singer', headcount: 3 })
  const [role] = await min.listRoles('b1')
  await min.addToPool('b1', role.id, M)
  const token = (await dev.redeemLink((await dev.createLink('b1', M, 'u')).token))!
  const device = (await dev.getDevice(token))!
  return { r, dev, min, push, role, device }
}
beforeEach(() => sendNotification.mockReset().mockResolvedValue({}))
afterEach(() => vi.unstubAllEnvs())

describe('pengingat jadwal H-3 / H-1', () => {
  it('mengirim ke HP yang mengaktifkan pengingat: H-3 dan H-1 masing-masing sekali, isi tanpa nama', async () => {
    const { r, dev, min, role, device } = await load()
    await dev.saveDevicePush(device.id, sub)
    await min.assign('b1', role.id, M, '2026-12-20') // H-3
    await min.assign('b1', role.id, M, '2026-12-18') // H-1
    expect(await r.sendRosterReminders(MORNING)).toBe(2)
    expect(await r.sendRosterReminders(MORNING)).toBe(0) // cron terpanggil ulang
    const bodies = sendNotification.mock.calls.map((c) => JSON.parse(c[1] as string))
    expect(bodies.map((b) => b.body).sort()).toEqual([
      '3 hari lagi Anda bertugas sebagai Singer. Buka untuk menjawab.',
      'Besok Anda bertugas sebagai Singer. Buka untuk menjawab.',
    ])
    expect(bodies[0]).toMatchObject({ title: 'Pengingat pelayanan', url: '/saya' })
  })
  it('tidak mengirim bila push mati, jam tenang, menolak, ditukar, atau di luar H-3/H-1', async () => {
    const { r, dev, min, role, device } = await load()
    await dev.saveDevicePush(device.id, sub)
    await min.assign('b1', role.id, M, '2026-12-20')
    await min.assign('b1', role.id, M, '2026-12-19') // H-2: tidak diingatkan
    expect(await r.sendRosterReminders(NIGHT)).toBe(0)
    const [a] = await min.listMemberAssignments(M, '2026-12-20')
    await min.respondAssignment(M, a.id, 'declined', '2026-12-17')
    expect(await r.sendRosterReminders(MORNING)).toBe(0)
    await min.respondAssignment(M, a.id, 'accepted', '2026-12-17')
    await min.replaceAssignment('b1', a.id, M).catch(() => undefined)
    expect(sendNotification).not.toHaveBeenCalled()
    const off = await load({ NEXT_PUBLIC_APP_URL: 'http://localhost:3000', VAPID_SUBJECT: '' })
    expect(await off.r.sendRosterReminders(MORNING)).toBe(0)
  })
  it('tanpa HP berlangganan klaim dilepas agar pengingat tetap terkirim setelah diaktifkan', async () => {
    const { r, dev, min, role, device } = await load()
    await min.assign('b1', role.id, M, '2026-12-20')
    expect(await r.sendRosterReminders(MORNING)).toBe(0)
    await dev.saveDevicePush(device.id, sub)
    expect(await r.sendRosterReminders(MORNING)).toBe(1)
  })
  it('langganan mati (410) dibuang dan tidak diulang; gagal total melepas klaim agar dicoba lagi', async () => {
    const { r, dev, min, role, device } = await load()
    await dev.saveDevicePush(device.id, sub)
    await min.assign('b1', role.id, M, '2026-12-20')
    sendNotification.mockRejectedValueOnce({ statusCode: 410 })
    expect(await r.sendRosterReminders(MORNING)).toBe(0)
    expect(await dev.listMemberPush(M)).toEqual([])
    await min.assign('b1', role.id, M, '2026-12-18')
    await dev.saveDevicePush(device.id, sub)
    sendNotification.mockRejectedValueOnce(new Error('jaringan'))
    expect(await r.sendRosterReminders(MORNING)).toBe(0)
    expect(await r.sendRosterReminders(MORNING)).toBe(1) // H-1 dicoba lagi; H-3 yang mati tidak diulang
  })
})
