import { afterEach, describe, expect, it, vi } from 'vitest'

async function load() {
  vi.resetModules()
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  vi.stubEnv('USE_MOCK_DATA', 'true')
  const d = await import('./devices')
  d.resetMockDevices()
  return d
}
afterEach(() => vi.unstubAllEnvs())
const M = '11111111-1111-4111-8111-111111111111'
const NOW = new Date('2026-12-17T00:00:00Z')
const DAY = 86_400_000

describe('perangkat jemaat (mode mock)', () => {
  it('tautan: sekali pakai, peek tidak menghabiskan, kedaluwarsa 7 hari, tautan baru membatalkan yang lama', async () => {
    const d = await load()
    const a = await d.createLink('b1', M, 'u1', NOW)
    expect(a.expiresAt).toBe(new Date(NOW.getTime() + 7 * DAY).toISOString())
    expect(await d.peekLink(a.token, NOW)).toBe(true)
    expect(await d.peekLink(a.token, NOW)).toBe(true)
    const b = await d.createLink('b1', M, 'u1', NOW)
    expect(await d.peekLink(a.token, NOW)).toBe(false)
    expect(await d.peekLink(b.token, new Date(NOW.getTime() + 7 * DAY + 1))).toBe(false)
    expect(await d.redeemLink(b.token, new Date(NOW.getTime() + 8 * DAY))).toBeNull()
    expect(await d.peekLink('bukan-token', NOW)).toBe(false)
    expect(await d.redeemLink('bukan-token', NOW)).toBeNull()
    const dev = await d.redeemLink(b.token, NOW)
    expect(dev).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(dev).not.toBe(b.token)
    expect(await d.redeemLink(b.token, NOW)).toBeNull()
    expect(await d.peekLink(b.token, NOW)).toBe(false)
  })
  it('perangkat: dikenali dari token, daftar, dicabut per cabang/jemaat, putus sendiri', async () => {
    const d = await load()
    const l = await d.createLink('b1', M, 'u1', NOW)
    const tok = (await d.redeemLink(l.token, NOW))!
    expect(await d.getDevice(tok)).toMatchObject({ memberId: M, branchId: 'b1' })
    expect(await d.getDevice(undefined)).toBeNull()
    expect(await d.getDevice('x'.repeat(43))).toBeNull()
    const [dev] = await d.listDevices(M)
    expect(dev.createdAt).toBe(NOW.toISOString())
    expect(await d.revokeDevice('b2', M, dev.id)).toBe(false)
    expect(await d.revokeDevice('b1', 'lain', dev.id)).toBe(false)
    expect(await d.revokeDevice('b1', M, dev.id)).toBe(true)
    expect(await d.revokeDevice('b1', M, dev.id)).toBe(false)
    expect(await d.getDevice(tok)).toBeNull()
    expect(await d.listDevices(M)).toEqual([])

    const t2 = (await d.redeemLink((await d.createLink('b1', M, 'u1', NOW)).token, NOW))!
    await d.revokeSelf((await d.getDevice(t2))!.id)
    expect(await d.getDevice(t2)).toBeNull()
    await d.revokeSelf('tidak-ada')
  })
  it('revokeAccess: per cabang atau semua cabang (+ tautan, tanggal berhalangan)', async () => {
    const d = await load()
    const t1 = (await d.redeemLink((await d.createLink('b1', M, 'u', NOW)).token, NOW))!
    const t2 = (await d.redeemLink((await d.createLink('b2', M, 'u', NOW)).token, NOW))!
    const pending = await d.createLink('b2', M, 'u', NOW)
    await d.addBlockout(M, '2026-12-20')
    await d.revokeAccess(M, 'b1')
    expect(await d.getDevice(t1)).toBeNull()
    expect(await d.getDevice(t2)).not.toBeNull()
    expect(await d.peekLink(pending.token, NOW)).toBe(true)
    expect(await d.listBlockouts(M, '2026-01-01')).toHaveLength(1)
    await d.revokeAccess(M, null)
    expect(await d.getDevice(t2)).toBeNull()
    expect(await d.peekLink(pending.token, NOW)).toBe(false)
    expect(await d.listBlockouts(M, '2026-01-01')).toEqual([])
  })
  it('tanggal berhalangan: tambah, dobel ditolak, urut, mulai dari tanggal, hapus, blockedOn', async () => {
    const d = await load()
    expect(await d.addBlockout(M, '2026-12-27')).toBe(true)
    expect(await d.addBlockout(M, '2026-12-27')).toBe(false)
    await d.addBlockout(M, '2026-12-20')
    await d.addBlockout('lain', '2026-12-20')
    expect(await d.listBlockouts(M, '2026-12-01')).toEqual(['2026-12-20', '2026-12-27'])
    expect(await d.listBlockouts(M, '2026-12-21')).toEqual(['2026-12-27'])
    expect([...(await d.blockedOn([M, 'x'], '2026-12-20'))]).toEqual([M])
    expect((await d.blockedOn([], '2026-12-20')).size).toBe(0)
    expect(await d.removeBlockout(M, '2026-12-20')).toBe(true)
    expect(await d.removeBlockout(M, '2026-12-20')).toBe(false)
  })
  it('blockedInRange: per tanggal, hanya anggota yang diminta dan dalam rentang', async () => {
    const d = await load()
    await d.addBlockout(M, '2026-12-20')
    await d.addBlockout(M, '2026-12-27')
    await d.addBlockout(M, '2027-01-03')
    await d.addBlockout('lain', '2026-12-20')
    expect(await d.blockedInRange([M], '2026-12-20', '2026-12-31')).toEqual({
      '2026-12-20': [M],
      '2026-12-27': [M],
    })
    expect(await d.blockedInRange([], '2026-12-20', '2026-12-31')).toEqual({})
  })
  it('push perangkat: satu per perangkat, endpoint unik, dibuang saat dicabut/diputus/akses dicabut', async () => {
    const d = await load()
    const connect = async (m: string) => {
      const t = (await d.redeemLink((await d.createLink('b1', m, 'u', NOW)).token, NOW))!
      return (await d.getDevice(t))!
    }
    const a = await connect(M)
    const sub = (n: number) => ({
      endpoint: `https://fcm.googleapis.com/${n}`,
      p256dh: 'p',
      auth: 'a',
    })
    expect(await d.hasDevicePush(a.id)).toBe(false)
    await d.saveDevicePush(a.id, sub(1))
    await d.saveDevicePush(a.id, sub(2))
    expect((await d.listMemberPush(M)).map((s) => s.endpoint)).toEqual([sub(2).endpoint])
    const b = await connect(M)
    await d.saveDevicePush(b.id, sub(2)) // endpoint yang sama pindah ke perangkat lain
    expect(await d.hasDevicePush(a.id)).toBe(false)
    expect(await d.hasDevicePush(b.id)).toBe(true)
    await d.removeDevicePush(b.id)
    expect(await d.listMemberPush(M)).toEqual([])
    await d.saveDevicePush(a.id, sub(3))
    await d.removeDevicePushByEndpoint(sub(3).endpoint)
    expect(await d.listMemberPush(M)).toEqual([])
    await d.saveDevicePush(a.id, sub(4))
    await d.revokeSelf(a.id)
    expect(await d.listMemberPush(M)).toEqual([])
    const c = await connect(M)
    await d.saveDevicePush(c.id, sub(5))
    await d.revokeDevice('b1', M, c.id)
    expect(await d.listMemberPush(M)).toEqual([])
    const e = await connect(M)
    await d.saveDevicePush(e.id, sub(6))
    await d.revokeAccess(M, null)
    expect(await d.hasDevicePush(e.id)).toBe(false)
    expect(await d.listMemberPush(M)).toEqual([])
  })
})
