import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  enableTwoFactor: vi.fn(),
  verifyTOTP: vi.fn(),
  disableTwoFactor: vi.fn(),
}))
const getSession = vi.fn()
const recordAudit = vi.fn()
vi.mock('@/lib/auth/auth', () => ({ getAuth: () => ({ api }) }))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
}))
vi.mock('./MfaForm', () => ({ MfaForm: (p: { enabled: boolean }) => `form:${p.enabled}` }))

import KeamananPage from './page'
import { mfaAction, type MfaState } from './actions'

const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const idle = { status: 'idle' } as const

beforeEach(() => {
  for (const m of [...Object.values(api), getSession, recordAudit]) m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1', twoFactorEnabled: false } })
})

describe('halaman keamanan', () => {
  it('tanpa sesi → masuk', async () => {
    getSession.mockResolvedValue(null)
    await expect(KeamananPage()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('menampilkan status MFA', async () => {
    expect(renderToStaticMarkup(await KeamananPage())).toContain('form:false')
    getSession.mockResolvedValue({ user: { id: 'u1', twoFactorEnabled: true } })
    expect(renderToStaticMarkup(await KeamananPage())).toContain('form:true')
  })
})

describe('mfaAction', () => {
  it('tanpa sesi → galat masuk', async () => {
    getSession.mockResolvedValue(null)
    expect(await mfaAction(idle, form({ intent: 'mulai' }))).toMatchObject({ galat: 'masuk' })
  })

  it('mulai: QR, kunci, dan kode cadangan; sandi salah → galat', async () => {
    api.enableTwoFactor.mockResolvedValue({
      method: 'totp',
      totpURI: 'otpauth://totp/x?secret=ABC',
      backupCodes: ['a-1', 'b-2'],
    })
    const r = await mfaAction(idle, form({ intent: 'mulai', password: 'sandi-panjang-1' }))
    expect(r).toMatchObject({ status: 'pindai', secret: 'ABC', codes: ['a-1', 'b-2'] })
    expect(r.qr).toMatch(/^data:image\/gif/)
    expect(await mfaAction(idle, form({ intent: 'mulai' }))).toMatchObject({ galat: 'sandi' })
    api.enableTwoFactor.mockRejectedValue(new Error('x'))
    expect(await mfaAction(idle, form({ intent: 'mulai', password: 'salah' }))).toMatchObject({
      galat: 'sandi',
    })
    api.enableTwoFactor.mockResolvedValue({ method: 'otp' })
    expect(await mfaAction(idle, form({ intent: 'mulai', password: 'x' }))).toMatchObject({
      galat: 'sandi',
    })
  })

  it('konfirmasi: kode benar mengaktifkan dan mencatat audit', async () => {
    api.verifyTOTP.mockResolvedValue({})
    const r = await mfaAction(idle, form({ intent: 'konfirmasi', code: '123456' }))
    expect(r).toEqual({ status: 'aktif' })
    expect(recordAudit).toHaveBeenCalledWith({ actorUserId: 'u1', action: 'auth.mfa_enabled' })
    expect(recordAudit.mock.calls[0]![0].action).toMatch(/^[a-z]+(\.[a-z_]+)+$/)
  })

  it('konfirmasi: kode salah mempertahankan langkah pindai', async () => {
    const prev: MfaState = { status: 'pindai', qr: 'q', codes: ['a'] }
    expect(await mfaAction(prev, form({ intent: 'konfirmasi', code: 'abc' }))).toMatchObject({
      status: 'pindai',
      galat: 'kode',
    })
    api.verifyTOTP.mockRejectedValue(new Error('x'))
    expect(await mfaAction(prev, form({ intent: 'konfirmasi', code: '123456' }))).toMatchObject({
      galat: 'kode',
    })
    expect(recordAudit).not.toHaveBeenCalled()
  })

  it('matikan: perlu sandi, lalu mencatat audit', async () => {
    expect(await mfaAction(idle, form({ intent: 'matikan' }))).toMatchObject({ galat: 'sandi' })
    api.disableTwoFactor.mockRejectedValue(new Error('x'))
    expect(await mfaAction(idle, form({ intent: 'matikan', password: 'salah' }))).toMatchObject({
      galat: 'sandi',
    })
    api.disableTwoFactor.mockResolvedValue({})
    expect(await mfaAction(idle, form({ intent: 'matikan', password: 'benar' }))).toEqual({
      status: 'mati',
    })
    expect(recordAudit).toHaveBeenCalledWith({ actorUserId: 'u1', action: 'auth.mfa_disabled' })
  })

  it('intent tidak dikenal tidak mengubah apa pun', async () => {
    expect(await mfaAction(idle, form({ intent: 'x' }))).toBe(idle)
  })
})
