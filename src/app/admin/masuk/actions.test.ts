import { beforeEach, describe, expect, it, vi } from 'vitest'

const signInEmail = vi.fn()
const signInUsername = vi.fn()
const signOut = vi.fn()
const verifyTOTP = vi.fn()
const verifyBackupCode = vi.fn()
vi.mock('@/lib/auth/auth', () => ({
  getAuth: () => ({ api: { signInEmail, signInUsername, signOut, verifyTOTP, verifyBackupCode } }),
}))
const recordAudit = vi.fn()
const getSession = vi.fn()
const isLoginLocked = vi.fn()
const recordLoginFailure = vi.fn()
const clearLoginFailures = vi.fn()
vi.mock('@/lib/data/login-throttle', () => ({
  isLoginLocked: (i: string) => isLoginLocked(i),
  recordLoginFailure: (i: string) => recordLoginFailure(i),
  clearLoginFailures: (i: string) => clearLoginFailures(i),
}))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/auth/session', () => ({ getRawSession: () => getSession() }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { signInAction, signOutAction, verifyMfaAction } from './actions'

const form = (identifier: unknown, password: unknown) => {
  const f = new FormData()
  if (identifier !== undefined) f.set('identifier', String(identifier))
  if (password !== undefined) f.set('password', String(password))
  return f
}

beforeEach(() => {
  signInEmail.mockReset()
  signInUsername.mockReset()
  isLoginLocked.mockReset().mockResolvedValue(false)
  recordLoginFailure.mockReset()
  clearLoginFailures.mockReset()
  signOut.mockReset()
  verifyTOTP.mockReset()
  verifyBackupCode.mockReset()
  recordAudit.mockReset()
  getSession.mockReset()
})

describe('signInAction', () => {
  it('input tidak valid → kembali ke form tanpa memanggil auth', async () => {
    await expect(signInAction(form('   ', 'x'))).rejects.toThrow('REDIRECT:/admin/masuk?galat=1')
    await expect(signInAction(form(undefined, undefined))).rejects.toThrow(
      'REDIRECT:/admin/masuk?galat=1',
    )
    expect(signInEmail).not.toHaveBeenCalled()
    expect(signInUsername).not.toHaveBeenCalled()
    expect(recordAudit).not.toHaveBeenCalled()
  })

  it('kredensial salah → pesan galat seragam', async () => {
    signInEmail.mockRejectedValue(new Error('INVALID'))
    await expect(signInAction(form('a@b.test', 'salah'))).rejects.toThrow(
      'REDIRECT:/admin/masuk?galat=1',
    )
    expect(recordLoginFailure).toHaveBeenCalledWith('a@b.test')
    expect(clearLoginFailures).not.toHaveBeenCalled()
  })

  it('nama pengguna → signInUsername; berhasil menghapus hitungan gagal', async () => {
    signInUsername.mockResolvedValue({ user: { id: 'u2' } })
    await expect(signInAction(form('Sari', 'benar-benar'))).rejects.toThrow('REDIRECT:/admin')
    expect(signInUsername).toHaveBeenCalledWith(
      expect.objectContaining({ body: { username: 'Sari', password: 'benar-benar' } }),
    )
    expect(signInEmail).not.toHaveBeenCalled()
    expect(clearLoginFailures).toHaveBeenCalledWith('Sari')
  })

  it('terkunci → ditolak tanpa mencoba sandi', async () => {
    isLoginLocked.mockResolvedValue(true)
    await expect(signInAction(form('sari', 'benar'))).rejects.toThrow(
      'REDIRECT:/admin/masuk?galat=kunci',
    )
    expect(signInUsername).not.toHaveBeenCalled()
    expect(recordAudit).toHaveBeenCalledWith({ actorUserId: null, action: 'auth.login_locked' })
  })

  it('akun nonaktif → sesi ditutup dan dihitung gagal', async () => {
    signInUsername.mockResolvedValue({ user: { id: 'u3', disabledAt: new Date() } })
    signOut.mockResolvedValue({})
    await expect(signInAction(form('sari', 'benar'))).rejects.toThrow(
      'REDIRECT:/admin/masuk?galat=1',
    )
    expect(signOut).toHaveBeenCalled()
    expect(recordLoginFailure).toHaveBeenCalledWith('sari')
    expect(recordAudit).toHaveBeenCalledWith({ actorUserId: null, action: 'auth.login_failed' })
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

describe('masuk dengan MFA', () => {
  const code = (c: string) => {
    const f = new FormData()
    f.set('code', c)
    return f
  }

  it('akun ber-MFA diarahkan ke kode, belum dicatat masuk', async () => {
    signInEmail.mockResolvedValue({ twoFactorRedirect: true })
    await expect(signInAction(form('a@b.test', 'benar'))).rejects.toThrow(
      'REDIRECT:/admin/masuk/verifikasi',
    )
    expect(recordAudit).not.toHaveBeenCalled()
  })

  it('kode 6 angka → TOTP, berhasil dicatat', async () => {
    verifyTOTP.mockResolvedValue({ user: { id: 'u1' } })
    await expect(verifyMfaAction(code('123456'))).rejects.toThrow('REDIRECT:/admin')
    expect(verifyBackupCode).not.toHaveBeenCalled()
    expect(recordAudit).toHaveBeenCalledWith({ actorUserId: 'u1', action: 'auth.login' })
    expect(recordAudit.mock.calls[0]![0].action).toMatch(/^[a-z]+(\.[a-z_]+)+$/)
  })

  it('kode lain → kode cadangan', async () => {
    verifyBackupCode.mockResolvedValue({ user: { id: 'u1' } })
    await expect(verifyMfaAction(code('abcde-12345'))).rejects.toThrow('REDIRECT:/admin')
    expect(verifyBackupCode).toHaveBeenCalled()
  })

  it('kode salah atau tidak valid → galat seragam', async () => {
    verifyTOTP.mockRejectedValue(new Error('INVALID'))
    await expect(verifyMfaAction(code('123456'))).rejects.toThrow(
      'REDIRECT:/admin/masuk/verifikasi?galat=1',
    )
    expect(recordAudit).toHaveBeenCalledWith({ actorUserId: null, action: 'auth.login_failed' })
    await expect(verifyMfaAction(code('1'))).rejects.toThrow(
      'REDIRECT:/admin/masuk/verifikasi?galat=1',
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
