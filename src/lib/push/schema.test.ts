import { describe, expect, it } from 'vitest'
import { urlBase64ToUint8Array, isIos } from './client'
import { isKnownPushEndpoint, isQuietHour, subscriptionSchema } from './schema'

const ok = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  keys: { p256dh: 'BNc-_abc123', auth: 'tBHI_abc' },
  topics: ['renungan'],
}

describe('endpoint push', () => {
  it('hanya https ke push service yang dikenal', () => {
    for (const good of [
      'https://fcm.googleapis.com/fcm/send/x',
      'https://updates.push.services.mozilla.com/wpush/v2/x',
      'https://wns2-par02p.notify.windows.com/w/?token=x',
      'https://web.push.apple.com/x',
    ])
      expect(isKnownPushEndpoint(good), good).toBe(true)
    for (const bad of [
      'http://fcm.googleapis.com/x',
      'https://evil.example/x',
      'https://fcm.googleapis.com.evil.example/x',
      'https://fcm.googleapis.com:8443/x',
      'https://169.254.169.254/latest',
      'bukan url',
    ])
      expect(isKnownPushEndpoint(bad), bad).toBe(false)
  })
})

describe('subscriptionSchema', () => {
  it('menerima langganan sah', () => {
    expect(subscriptionSchema.safeParse(ok).success).toBe(true)
    expect(subscriptionSchema.safeParse({ ...ok, topics: [] }).success).toBe(true)
  })
  it('menolak: endpoint asing, kunci bukan base64url, topik asing (termasuk persembahan), terlalu panjang', () => {
    for (const bad of [
      { endpoint: 'https://evil.example/x' },
      { keys: { p256dh: 'a b', auth: 'x' } },
      { keys: { p256dh: 'x'.repeat(201), auth: 'x' } },
      { topics: ['persembahan'] },
      { topics: ['renungan', 'renungan', 'pengumuman'] },
      { endpoint: `https://fcm.googleapis.com/${'a'.repeat(500)}` },
    ])
      expect(subscriptionSchema.safeParse({ ...ok, ...bad }).success).toBe(false)
  })
})

describe('jam tenang (WIB)', () => {
  const at = (hourWib: number) => new Date(Date.UTC(2026, 11, 17, hourWib - 7, 30))
  it('21.00–04.59 tenang; 05.00–20.59 boleh', () => {
    for (const h of [21, 22, 23, 0, 3, 4]) expect(isQuietHour(at(h)), String(h)).toBe(true)
    for (const h of [5, 6, 12, 20]) expect(isQuietHour(at(h)), String(h)).toBe(false)
  })
})

describe('client helpers', () => {
  it('base64url → bytes; deteksi iOS', () => {
    expect([...urlBase64ToUint8Array('AQID')]).toEqual([1, 2, 3])
    expect([...urlBase64ToUint8Array('-_8')]).toEqual([251, 255])
    expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toBe(true)
    expect(isIos('Mozilla/5.0 (Linux; Android 14)')).toBe(false)
  })
})
