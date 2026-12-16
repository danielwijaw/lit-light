import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'utama' }))
import { managedBranchId } from './branch'

describe('managedBranchId', () => {
  it('Admin Gereja → cabang utama', async () => {
    expect(await managedBranchId([{ role: 'church_admin', branchId: null }])).toBe('utama')
  })
  it('peran per cabang → cabangnya', async () => {
    expect(await managedBranchId([{ role: 'secretary', branchId: 'b2' }])).toBe('b2')
  })
  it('tanpa grant → null', async () => {
    expect(await managedBranchId([])).toBeNull()
  })
})
