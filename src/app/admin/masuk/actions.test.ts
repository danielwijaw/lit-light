import { beforeEach, describe, expect, it, vi } from 'vitest'

const signInEmail = vi.fn()
const signOut = vi.fn()
vi.mock('@/lib/auth/auth', () => ({ getAuth: () => ({ api: { signInEmail, signOut } }) }))
const recordAudit = vi.fn()
const getSession = vi.fn()
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { signInAction, signOutAction } from './actions'

const form = (email: unknown, password: unknown) => {
  const f = new FormData()
  if (email !== undefined) f.set('email', String(email))
  if (password !== undefined) f.set('password', String(password))
  return f
}

beforeEach(() => {
  signInEmail.mockReset()
  signOut.mockReset()
  recordAudit.mockReset()
  getSession.mockReset()
})

describe('signInAction', () => {
  it('input tidak valid → kembali ke form tanpa memanggil auth', async () => {
    await expect(signInAction(form('bukan-email', 'x'))).rejects.toThrow(
      'REDIRECT:/admin/masuk?galat=1',
    )
    await expect(signInAction(form(undefined, undefined))).rejects.toThrow(
      'REDIRECT:/admin/masuk?galat=1',
    )
    expect(signInEmail).not.toHaveBeenCalled()
    expect(recordAudit).not.toHaveBeenCalled()
  })

  it('kredensial salah → pesan galat seragam', async () => {
    signInEmail.mockRejectedValue(new Error('INVALID'))
    await expect(signInAction(form('a@b.test', 'salah'))).rejects.toThrow(
      'REDIRECT:/admin/masuk?galat=1',
    )
  })

  it('berhasil → ke dasbor', async () => {
    signInEmail.mockResolvedValue({ user: { id: 'u1' } })
    await expect(signInAction(form('a@b.test', 'benar'))).rejects.toThrow('REDIRECT:/admin')
    expect(recordAudit).toHaveBeenCalledWith({ actorUserId: 'u1', action: 'auth.login' })
    expect(signInEmail).toHaveBeenCalledWith(
      expect.objectContaining({ body: { email: 'a@b.test', password: 'benar' } }),
    )
  })
})

describe('signOutAction', () => {
  it('keluar mencatat audit, lalu ke halaman masuk', async () => {
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    signOut.mockResolvedValue({})
    await expect(signOutAction()).rejects.toThrow('REDIRECT:/admin/masuk')
    expect(recordAudit).toHaveBeenCalledWith({ actorUserId: 'u1', action: 'auth.logout' })
    expect(signOut).toHaveBeenCalled()
  })

  it('tanpa sesi tetap menutup dengan aman tanpa audit', async () => {
    getSession.mockResolvedValue(null)
    signOut.mockResolvedValue({})
    await expect(signOutAction()).rejects.toThrow('REDIRECT:/admin/masuk')
    expect(recordAudit).not.toHaveBeenCalled()
  })
})
