import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSessionApi = vi.fn()
vi.mock('./auth', () => ({ getAuth: () => ({ api: { getSession: getSessionApi } }) }))
const requestHeaders = new Headers({ cookie: 'a=b' })
vi.mock('next/headers', () => ({ headers: async () => requestHeaders }))
const redirect = vi.fn((to: string) => {
  throw new Error(`redirect:${to}`)
})
vi.mock('next/navigation', () => ({ redirect: (to: string) => redirect(to) }))

import { getRawSession, getSession } from './session'

beforeEach(() => {
  getSessionApi.mockReset().mockResolvedValue({ user: { id: 'u1' } })
  redirect.mockClear()
})

describe('getSession', () => {
  it('membaca sesi dengan header permintaan saat ini', async () => {
    expect(await getSession()).toEqual({ user: { id: 'u1' } })
    expect(getSessionApi).toHaveBeenCalledWith({ headers: requestHeaders })
  })
  it('tanpa sesi → null', async () => {
    getSessionApi.mockResolvedValue(null)
    expect(await getSession()).toBeNull()
  })
  it('akun nonaktif dianggap tidak punya sesi', async () => {
    getSessionApi.mockResolvedValue({ user: { id: 'u1', disabledAt: new Date() } })
    expect(await getSession()).toBeNull()
    expect(await getRawSession()).toBeNull()
  })
  it('sandi sementara → dialihkan ke ganti sandi; versi mentah tidak', async () => {
    getSessionApi.mockResolvedValue({ user: { id: 'u1', mustChangePassword: true } })
    await expect(getSession()).rejects.toThrow('redirect:/admin/ganti-sandi')
    expect((await getRawSession())?.user.id).toBe('u1')
  })
})
