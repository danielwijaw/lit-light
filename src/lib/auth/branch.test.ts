import { beforeEach, describe, expect, it, vi } from 'vitest'

const cookie = vi.fn()
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => cookie() }) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'utama' }))
vi.mock('@/lib/data/branches', () => ({
  listBranches: async () => [
    { id: 'utama', name: 'Pusat' },
    { id: 'timur', name: 'Timur' },
  ],
}))
import { isAllBranches, managedBranchId } from './branch'

const admin = [{ role: 'church_admin' as const, branchId: null }]
beforeEach(() => cookie.mockReset())

describe('managedBranchId', () => {
  it('Admin Gereja tanpa pilihan → cabang utama', async () => {
    expect(await managedBranchId(admin)).toBe('utama')
  })
  it('Admin Gereja dengan cabang terpilih yang nyata → cabang itu; yang palsu diabaikan', async () => {
    cookie.mockReturnValue({ value: 'timur' })
    expect(await managedBranchId(admin)).toBe('timur')
    cookie.mockReturnValue({ value: 'palsu' })
    expect(await managedBranchId(admin)).toBe('utama')
  })
  it('peran per cabang → cabangnya, cookie diabaikan', async () => {
    cookie.mockReturnValue({ value: 'timur' })
    expect(await managedBranchId([{ role: 'secretary', branchId: 'b2' }])).toBe('b2')
  })
  it('tanpa grant → null', async () => {
    expect(await managedBranchId([])).toBeNull()
  })
  it('isAllBranches', () => {
    expect(isAllBranches(admin)).toBe(true)
    expect(isAllBranches([{ role: 'secretary', branchId: 'b' }])).toBe(false)
  })
})
