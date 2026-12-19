import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  getRawSession: vi.fn(),
  changePassword: vi.fn(),
  getSessionApi: vi.fn(),
  clearMustChangePassword: vi.fn(),
  recordAudit: vi.fn(),
  formState: { status: 'idle' } as unknown,
}))
vi.mock('@/lib/auth/session', () => ({ getRawSession: () => h.getRawSession() }))
vi.mock('@/lib/auth/auth', () => ({
  getAuth: () => ({ api: { changePassword: h.changePassword, getSession: h.getSessionApi } }),
}))
vi.mock('@/lib/data/staff-accounts', () => ({
  clearMustChangePassword: (id: string) => h.clearMustChangePassword(id),
}))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => h.recordAudit(e) }))
const requestHeaders = new Headers({ cookie: 'a=b' })
vi.mock('next/headers', () => ({
  headers: async () => requestHeaders,
  cookies: async () => ({ toString: () => 'session=baru' }),
}))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
}))
vi.mock('react', async (orig) => ({
  ...(await orig<typeof import('react')>()),
  useActionState: (action: unknown) => [h.formState, action, false],
}))

import GantiSandiPage from './page'
import { GantiSandiForm } from './GantiSandiForm'
import { changePasswordAction, type GantiSandiState } from './actions'

const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const idle: GantiSandiState = { status: 'idle' }
const ok = { current: 'SandiSementara1', next: 'kopi-susu-hangat', confirm: 'kopi-susu-hangat' }

beforeEach(() => {
  for (const m of [
    h.getRawSession,
    h.changePassword,
    h.getSessionApi,
    h.clearMustChangePassword,
    h.recordAudit,
  ])
    m.mockReset()
  h.formState = { status: 'idle' }
  h.getRawSession.mockResolvedValue({ user: { id: 'u1', username: 'sari' } })
  h.changePassword.mockResolvedValue({})
})

describe('halaman ganti sandi', () => {
  it('tanpa sesi → masuk', async () => {
    h.getRawSession.mockResolvedValue(null)
    await expect(GantiSandiPage()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('sandi sementara: teks wajib dan tanpa tautan kembali; sukarela: ada tautan kembali', async () => {
    h.getRawSession.mockResolvedValue({ user: { id: 'u1', mustChangePassword: true } })
    const forced = renderToStaticMarkup(await GantiSandiPage())
    expect(forced).toContain('masih sementara')
    expect(forced).not.toContain('Kembali ke keamanan akun')
    h.getRawSession.mockResolvedValue({ user: { id: 'u1' } })
    const voluntary = renderToStaticMarkup(await GantiSandiPage())
    expect(voluntary).toContain('perangkat lain')
    expect(voluntary).toContain('Kembali ke keamanan akun')
  })
})

describe('form', () => {
  it('memuat tiga isian dan menampilkan galat', () => {
    const html = renderToStaticMarkup(<GantiSandiForm />)
    for (const n of ['current', 'next', 'confirm']) expect(html).toContain(`name="${n}"`)
    h.formState = { status: 'galat', pesan: 'Kata sandi sekarang belum tepat.' }
    expect(renderToStaticMarkup(<GantiSandiForm />)).toContain('belum tepat')
  })
})

describe('changePasswordAction', () => {
  it('tanpa sesi → masuk', async () => {
    h.getRawSession.mockResolvedValue(null)
    await expect(changePasswordAction(idle, form(ok))).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('isian kurang, ulangan beda, sandi lemah/umum/sama → galat tanpa menyentuh Better Auth', async () => {
    for (const o of [
      {},
      { ...ok, confirm: 'lain-sama-sekali' },
      { ...ok, next: 'pendek', confirm: 'pendek' },
      { ...ok, next: 'password123', confirm: 'password123' },
      { ...ok, next: 'sari', confirm: 'sari' },
      { current: 'samasamasama', next: 'samasamasama', confirm: 'samasamasama' },
    ]) {
      expect((await changePasswordAction(idle, form(o))).status).toBe('galat')
    }
    expect(h.changePassword).not.toHaveBeenCalled()
  })
  it('sandi sekarang salah → galat tanpa melepas penanda atau mencatat audit', async () => {
    h.changePassword.mockRejectedValue(new Error('INVALID_PASSWORD'))
    expect(await changePasswordAction(idle, form(ok))).toEqual({
      status: 'galat',
      pesan: 'Kata sandi sekarang belum tepat.',
    })
    expect(h.clearMustChangePassword).not.toHaveBeenCalled()
    expect(h.recordAudit).not.toHaveBeenCalled()
  })
  it('berhasil: sesi lain dicabut, penanda dilepas, audit tanpa sandi, cookie disegarkan, ke dasbor', async () => {
    await expect(changePasswordAction(idle, form(ok))).rejects.toThrow('REDIRECT:/admin')
    expect(h.changePassword).toHaveBeenCalledWith({
      body: {
        currentPassword: 'SandiSementara1',
        newPassword: 'kopi-susu-hangat',
        revokeOtherSessions: true,
      },
      headers: requestHeaders,
    })
    expect(h.clearMustChangePassword).toHaveBeenCalledWith('u1')
    expect(h.recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'auth.password_changed',
      targetType: 'user',
      targetId: 'u1',
    })
    expect(JSON.stringify(h.recordAudit.mock.calls)).not.toContain('kopi-susu')
    // penyegaran memakai cookie BARU, bukan header permintaan (sesi lama sudah dicabut)
    const refresh = h.getSessionApi.mock.calls[0]![0]
    expect(refresh.headers.get('cookie')).toBe('session=baru')
    expect(refresh.query).toEqual({ disableCookieCache: true })
  })
})
