import { beforeEach, describe, expect, it, vi } from 'vitest'

const store = new Map<string, string>()
const set = vi.fn((k: string, v: string) => void store.set(k, v))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (k: string) => (store.has(k) ? { value: store.get(k) } : undefined),
    set,
  }),
}))
const getDevice = vi.fn()
vi.mock('@/lib/data/devices', () => ({ getDevice: (t: unknown) => getDevice(t) }))

import { clearDeviceCookie, currentDevice, setDeviceCookie } from './cookie'

beforeEach(() => {
  store.clear()
  set.mockClear()
  getDevice.mockReset()
})

describe('cookie perangkat', () => {
  it('currentDevice meneruskan nilai cookie ke seam', async () => {
    getDevice.mockResolvedValue({ id: 'd' })
    expect(await currentDevice()).toEqual({ id: 'd' })
    expect(getDevice).toHaveBeenLastCalledWith(undefined)
    store.set('ll_perangkat', 'tok')
    await currentDevice()
    expect(getDevice).toHaveBeenLastCalledWith('tok')
  })
  it('set: httpOnly, lax, 180 hari; clear: kedaluwarsa', async () => {
    await setDeviceCookie('tok')
    expect(set).toHaveBeenCalledWith(
      'll_perangkat',
      'tok',
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 180 * 86_400 }),
    )
    await clearDeviceCookie()
    expect(set).toHaveBeenLastCalledWith(
      'll_perangkat',
      '',
      expect.objectContaining({ maxAge: 0, httpOnly: true }),
    )
  })
})
