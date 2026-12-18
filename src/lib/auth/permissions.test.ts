import { describe, expect, it } from 'vitest'
import {
  can,
  PERMISSIONS,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  ROLES,
  type Grant,
  type Permission,
  type Role,
} from './permissions'

const PUSAT = 'b1'
const TIMUR = 'b2'
const subject = (...grants: Grant[]) => ({ grants })

describe('can()', () => {
  it('tanpa grant selalu ditolak (deny-by-default)', () => {
    for (const p of PERMISSIONS) expect(can(subject(), p, PUSAT)).toBe(false)
  })

  it('Admin Gereja boleh semua izin di cabang mana pun dan untuk konten seluruh gereja', () => {
    const admin = subject({ role: 'church_admin', branchId: null })
    for (const p of PERMISSIONS) {
      expect(can(admin, p, PUSAT)).toBe(true)
      expect(can(admin, p, TIMUR)).toBe(true)
      expect(can(admin, p, null)).toBe(true)
    }
  })

  it('peran per cabang hanya berlaku di cabangnya', () => {
    const sekretaris = subject({ role: 'secretary', branchId: PUSAT })
    expect(can(sekretaris, 'member.write', PUSAT)).toBe(true)
    expect(can(sekretaris, 'member.write', TIMUR)).toBe(false)
  })

  it('peran per cabang tidak boleh mengubah konten milik seluruh gereja (branchId null)', () => {
    expect(can(subject({ role: 'secretary', branchId: PUSAT }), 'page.edit', null)).toBe(false)
  })

  it('izin di luar peran ditolak walau cabangnya benar', () => {
    const bendahara = subject({ role: 'treasurer', branchId: PUSAT })
    expect(can(bendahara, 'finance.write', PUSAT)).toBe(true)
    expect(can(bendahara, 'member.read', PUSAT)).toBe(false)
    expect(can(bendahara, 'giving.approve', PUSAT)).toBe(false)
    expect(can(bendahara, 'finance.publish', PUSAT)).toBe(true)
    expect(can(subject({ role: 'secretary', branchId: PUSAT }), 'finance.publish', PUSAT)).toBe(
      false,
    )
  })

  it('beberapa grant digabung per cabang', () => {
    const dua = subject(
      { role: 'secretary', branchId: PUSAT },
      { role: 'treasurer', branchId: TIMUR },
    )
    expect(can(dua, 'member.read', PUSAT)).toBe(true)
    expect(can(dua, 'finance.read', TIMUR)).toBe(true)
    expect(can(dua, 'finance.read', PUSAT)).toBe(false)
  })

  it('peran tak dikenal ditolak (fail-closed)', () => {
    const rusak = subject({ role: 'superuser' as Role, branchId: null })
    expect(can(rusak, 'member.read', PUSAT)).toBe(false)
  })
})

describe('matriks peran', () => {
  it('semua izin yang dipakai peran ada di daftar izin, dan semua peran berlabel', () => {
    for (const role of ROLES) {
      expect(ROLE_LABELS[role]).toBeTruthy()
      for (const p of ROLE_PERMISSIONS[role]) expect(PERMISSIONS).toContain(p)
    }
  })

  it('permohonan doa hanya Admin Gereja dan Gembala (Sekretaris tidak)', () => {
    const holders = ROLES.filter((r) => ROLE_PERMISSIONS[r].includes('prayer.read'))
    expect(holders).toEqual(['church_admin', 'pastor'])
  })

  it('komsel dikelola Admin Gereja, Sekretaris, dan Gembala (Bendahara tidak)', () => {
    const holders = ROLES.filter((r) => ROLE_PERMISSIONS[r].includes('komsel.manage'))
    expect(holders).toEqual(['church_admin', 'secretary', 'pastor'])
  })

  it('izin sensitif hanya Admin Gereja', () => {
    const onlyAdmin: Permission[] = [
      'audit.read',
      'user.manage',
      'giving.approve',
      'member.export',
      'member.erase',
    ]
    for (const p of onlyAdmin) {
      const holders = ROLES.filter((r) => ROLE_PERMISSIONS[r].includes(p))
      expect(holders, p).toEqual(['church_admin'])
    }
  })
})
