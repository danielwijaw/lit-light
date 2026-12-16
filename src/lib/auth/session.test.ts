import { describe, expect, it, vi } from 'vitest'

const getSessionApi = vi.fn(async () => ({ user: { id: 'u1' } }))
vi.mock('./auth', () => ({ getAuth: () => ({ api: { getSession: getSessionApi } }) }))
const requestHeaders = new Headers({ cookie: 'a=b' })
vi.mock('next/headers', () => ({ headers: async () => requestHeaders }))

describe('getSession', () => {
  it('membaca sesi dengan header permintaan saat ini', async () => {
    const { getSession } = await import('./session')
    expect(await getSession()).toEqual({ user: { id: 'u1' } })
    expect(getSessionApi).toHaveBeenCalledWith({ headers: requestHeaders })
  })
})
