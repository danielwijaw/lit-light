import { describe, expect, it } from 'vitest'
import { needsMfaReminder, secretFromUri } from './mfa'

describe('needsMfaReminder', () => {
  it('admin/bendahara tanpa MFA diingatkan; yang lain atau yang sudah aktif tidak', () => {
    expect(needsMfaReminder([{ role: 'church_admin', branchId: null }], false)).toBe(true)
    expect(needsMfaReminder([{ role: 'treasurer', branchId: 'b' }], false)).toBe(true)
    expect(needsMfaReminder([{ role: 'treasurer', branchId: 'b' }], true)).toBe(false)
    expect(needsMfaReminder([{ role: 'secretary', branchId: 'b' }], false)).toBe(false)
    expect(needsMfaReminder([], false)).toBe(false)
  })
})

describe('secretFromUri', () => {
  it('mengambil secret atau kosong bila tidak valid', () => {
    expect(secretFromUri('otpauth://totp/x?secret=ABC123&issuer=y')).toBe('ABC123')
    expect(secretFromUri('otpauth://totp/x')).toBe('')
    expect(secretFromUri('bukan uri')).toBe('')
  })
})
