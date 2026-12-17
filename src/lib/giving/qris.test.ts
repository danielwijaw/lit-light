import { describe, expect, it } from 'vitest'
import { fakeQris } from '../../../tests/helpers/qris'
import { crc16, parseQris, qrDataUrl } from './qris'

describe('crc16', () => {
  it('vektor baku CCITT-FALSE', () => {
    expect(crc16('123456789')).toBe('29B1')
  })
})

describe('parseQris', () => {
  it('membaca merchant, kota, NMID dari QRIS statis yang sah', () => {
    const r = parseQris(`  ${fakeQris()}\n`)
    expect(r).toMatchObject({
      ok: true,
      qris: { merchant: 'GKI CONTOH', city: 'JAKARTA', nmid: 'ID1234567890123' },
    })
  })
  it('menolak CRC salah / teks terpotong / diubah satu huruf', () => {
    const p = fakeQris()
    expect(parseQris(p.slice(0, -1))).toEqual({ ok: false, reason: 'format' })
    expect(parseQris(p.replace('GKI CONTOH', 'GKI CONTOK'))).toEqual({ ok: false, reason: 'crc' })
  })
  it('menolak bentuk tak sah', () => {
    for (const bad of [
      '',
      'abc',
      'x'.repeat(700),
      `${'0'.repeat(50)}é`,
      '00020101021126' + '9'.repeat(40),
    ])
      expect(parseQris(bad)).toEqual({ ok: false, reason: 'format' })
    // tag dobel
    const dup = '000201' + '000201' + '5802ID' + '59' + '10' + 'A'.repeat(10) + '6304'
    expect(parseQris(dup + crc16(dup)).ok).toBe(false)
  })
  it('menolak QR dinamis/bernominal, negara lain, dan bukan QRIS', () => {
    expect(parseQris(fakeQris({ dynamic: true }))).toEqual({ ok: false, reason: 'dinamis' })
    expect(parseQris(fakeQris({ amount: '10000' }))).toEqual({ ok: false, reason: 'dinamis' })
    expect(parseQris(fakeQris({ country: 'SG' }))).toEqual({ ok: false, reason: 'negara' })
    expect(parseQris(fakeQris({ domain: 'ID.CO.BANK.WWW' }))).toEqual({
      ok: false,
      reason: 'bukan_qris',
    })
    expect(parseQris(fakeQris({ merchant: ' ' }))).toEqual({ ok: false, reason: 'bukan_qris' })
  })
})

describe('qrDataUrl', () => {
  it('membuat gambar data URI dari teks QRIS', () => {
    expect(qrDataUrl(fakeQris())).toMatch(/^data:image\/gif;base64,/)
  })
})
