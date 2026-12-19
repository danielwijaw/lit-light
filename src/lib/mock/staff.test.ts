import { describe, expect, it } from 'vitest'
import { DEMO_ADMIN } from './fixtures'
import { mockStaff, resetMockStaff } from './staff'

describe('mockStaff', () => {
  it('berisi dua akun demo, bisa diubah, dan direset', () => {
    resetMockStaff()
    expect([...mockStaff().keys()]).toEqual(['demo-admin', 'demo-secretary'])
    expect(mockStaff().get(DEMO_ADMIN.id)).toMatchObject({ username: 'admin', disabled: false })
    mockStaff().get(DEMO_ADMIN.id)!.disabled = true
    expect(mockStaff().get(DEMO_ADMIN.id)!.disabled).toBe(true)
    resetMockStaff()
    expect(mockStaff().get(DEMO_ADMIN.id)!.disabled).toBe(false)
  })
})
