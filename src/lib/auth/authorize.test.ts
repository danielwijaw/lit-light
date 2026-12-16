import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const recordAudit = vi.fn()
vi.mock('./session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: (id: string) => getGrants(id) }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { authorize, ForbiddenError } from './authorize'

beforeEach(() => {
  getSession.mockReset()
  getGrants.mockReset()
  recordAudit.mockReset()
})

describe('authorize', () => {
  it('tanpa sesi → ke halaman masuk, tanpa membaca peran', async () => {
    getSession.mockResolvedValue(null)
    await expect(authorize('member.read', 'b1')).rejects.toThrow('REDIRECT:/admin/masuk')
    expect(getGrants).not.toHaveBeenCalled()
  })

  it('izin cukup → mengembalikan pengguna beserta grant', async () => {
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    const user = await authorize('member.read', 'b1')
    expect(user).toEqual({ id: 'u1', grants: [{ role: 'secretary', branchId: 'b1' }] })
    expect(recordAudit).not.toHaveBeenCalled()
  })

  it('izin kurang → dicatat di audit lalu ditolak', async () => {
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    const error = await authorize('finance.write', 'b1').catch((e) => e)
    expect(error).toBeInstanceOf(ForbiddenError)
    expect(error.permission).toBe('finance.write')
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'authz.denied',
      targetType: 'permission',
      targetId: 'finance.write',
      branchId: 'b1',
    })
  })

  it('cabang lain ditolak walau perannya benar', async () => {
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    await expect(authorize('member.read', 'b2')).rejects.toBeInstanceOf(ForbiddenError)
  })
})
