import { describe, expect, it } from 'vitest'
import { RETENTION_DEFAULTS, retentionFromForm } from './schema'

const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const ok = {
  guestMonths: '6',
  prayerClosedDays: '30',
  prayerOpenMonths: '9',
  requestClosedDays: '45',
  requestOpenMonths: '8',
}

describe('retentionFromForm', () => {
  it('menerima angka dalam batas', () => {
    expect(retentionFromForm(form(ok))).toMatchObject({
      success: true,
      data: { guestMonths: 6, prayerClosedDays: 30, requestOpenMonths: 8 },
    })
    expect(
      retentionFromForm(form({ ...ok, prayerClosedDays: '365', guestMonths: '1' })).success,
    ).toBe(true)
  })
  it('menolak di atas batas 12 bulan / 365 hari, nol, pecahan, dan kosong', () => {
    for (const bad of [
      { guestMonths: '13' },
      { prayerOpenMonths: '0' },
      { prayerClosedDays: '366' },
      { requestClosedDays: '1.5' },
      { requestOpenMonths: 'abc' },
    ])
      expect(retentionFromForm(form({ ...ok, ...bad })).success).toBe(false)
    expect(retentionFromForm(new FormData()).success).toBe(false)
  })
  it('nilai bawaan sama dengan janji awal', () => {
    expect(RETENTION_DEFAULTS).toEqual({
      guestMonths: 12,
      prayerClosedDays: 90,
      prayerOpenMonths: 12,
      requestClosedDays: 90,
      requestOpenMonths: 12,
    })
  })
})
