import { describe, expect, it } from 'vitest'
import { grantFromForm } from './grant-schema'

const B = '123e4567-e89b-12d3-a456-426614174001'
const f = (o: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(o)) fd.set(k, v)
  return grantFromForm(fd)
}

describe('grantFromForm', () => {
  it('admin tanpa cabang dan peran lain dengan cabang sah', () => {
    expect(f({ userId: 'u', role: 'church_admin', branchId: '' }).success).toBe(true)
    expect(f({ userId: 'u', role: 'pastor', branchId: B }).success).toBe(true)
  })
  it('menolak kombinasi salah, peran tak dikenal, id kosong, cabang bukan uuid', () => {
    expect(f({ userId: 'u', role: 'church_admin', branchId: B }).success).toBe(false)
    expect(f({ userId: 'u', role: 'pastor', branchId: '' }).success).toBe(false)
    expect(f({ userId: 'u', role: 'root', branchId: B }).success).toBe(false)
    expect(f({ userId: ' ', role: 'pastor', branchId: B }).success).toBe(false)
    expect(f({ userId: 'u', role: 'pastor', branchId: 'x' }).success).toBe(false)
    expect(grantFromForm(new FormData()).success).toBe(false)
  })
})
