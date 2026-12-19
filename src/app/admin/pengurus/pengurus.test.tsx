import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  Forbidden: class Forbidden extends Error {},
  getSession: vi.fn(),
  getGrants: vi.fn(),
  listStaff: vi.fn(),
  listBranches: vi.fn(),
  authorize: vi.fn(),
  recordAudit: vi.fn(),
  createStaffAccount: vi.fn(),
  resetStaffPassword: vi.fn(),
  setStaffDisabled: vi.fn(),
  formState: { status: 'idle' } as unknown,
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => h.getSession() }))
vi.mock('@/lib/data/grants', () => ({
  getGrants: (...a: unknown[]) => h.getGrants(...a),
  listStaff: () => h.listStaff(),
}))
vi.mock('@/lib/data/branches', () => ({ listBranches: () => h.listBranches() }))
vi.mock('@/lib/auth/authorize', () => ({
  authorize: (...a: unknown[]) => h.authorize(...a),
  ForbiddenError: h.Forbidden,
}))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => h.recordAudit(e) }))
vi.mock('@/lib/data/staff-accounts', () => ({
  createStaffAccount: (...a: unknown[]) => h.createStaffAccount(...a),
  resetStaffPassword: (...a: unknown[]) => h.resetStaffPassword(...a),
  setStaffDisabled: (...a: unknown[]) => h.setStaffDisabled(...a),
}))
const notifyStaff = vi.fn()
vi.mock('@/lib/notifications/notify', () => ({
  notifyStaff: (...a: unknown[]) => notifyStaff(...a),
}))
const revalidatePath = vi.fn()
vi.mock('next/cache', () => ({ revalidatePath: (p: string) => revalidatePath(p) }))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
}))
vi.mock('react', async (orig) => ({
  ...(await orig<typeof import('react')>()),
  useActionState: (action: unknown) => [h.formState, action, false],
}))

import PengurusPage from './page'
import { CreateStaffForm, ResetPasswordForm } from './PengurusForms'
import {
  createStaffAction,
  resetStaffPasswordAction,
  setStaffDisabledAction,
  type PengurusState,
} from './actions'

const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const idle: PengurusState = { status: 'idle' }

beforeEach(() => {
  for (const [k, m] of Object.entries(h))
    if (typeof m === 'function' && k !== 'Forbidden') (m as ReturnType<typeof vi.fn>).mockReset()
  h.formState = { status: 'idle' }
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  h.authorize.mockResolvedValue({ id: 'u1' })
  h.listBranches.mockResolvedValue([{ id: 'b1', name: 'Pusat' }])
  h.listStaff.mockResolvedValue([
    {
      userId: 'u1',
      name: 'Ani',
      username: 'ani',
      email: 'a@x.test',
      disabled: false,
      mustChangePassword: false,
      grants: [{ role: 'church_admin', branchId: null }],
    },
    {
      userId: 'u2',
      name: 'Budi',
      username: null,
      email: 'b@x.test',
      disabled: false,
      mustChangePassword: true,
      grants: [{ role: 'secretary', branchId: 'b1' }],
    },
    {
      userId: 'u3',
      name: 'Cici',
      username: 'cici',
      email: 'c@x.invalid',
      disabled: true,
      mustChangePassword: false,
      grants: [],
    },
  ])
})

describe('halaman akun pengurus', () => {
  const render = async (sp = {}) =>
    renderToStaticMarkup(await PengurusPage({ searchParams: Promise.resolve(sp) }))

  it('tanpa sesi → masuk; bukan Admin Gereja → ditolak halus', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u2' } })
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await render()).toContain('hanya untuk Admin Gereja')
  })

  it('menampilkan akun, status, peran, dan tombol yang sesuai', async () => {
    const html = await render()
    expect(html).toContain('Buat akun baru')
    expect(html).toContain('Nama pengguna: ani')
    expect(html).toContain('Masuk dengan email: b@x.test')
    expect(html).toContain('Belum ganti sandi sementara')
    expect(html).toContain('Nonaktif')
    expect(html).toContain('Admin Gereja · Semua cabang')
    expect(html).toContain('Sekretaris · Pusat')
    expect(html).toContain('Belum memegang peran')
    expect(html).toContain('Reset sandi Budi')
    expect(html).not.toContain('Reset sandi Cici') // nonaktif tidak bisa direset
    expect(html).toContain('Nonaktifkan Budi')
    expect(html).toContain('Aktifkan Cici')
    expect(html).not.toContain('Nonaktifkan Ani') // tak bisa menonaktifkan diri sendiri
    expect(html).toContain('(Anda)')
  })

  it('pesan berhasil dan galat; kode galat tak dikenal jatuh ke pesan akun', async () => {
    expect(await render({ ok: 'aktif' })).toContain('diaktifkan lagi')
    expect(await render({ ok: 'nonaktif' })).toContain('dinonaktifkan')
    expect(await render({ galat: 'last_admin' })).toContain('Admin Gereja aktif terakhir')
    expect(await render({ galat: 'aneh' })).toContain('Akun tidak ditemukan')
  })
})

describe('form klien', () => {
  it('form buat akun menampilkan sandi sementara sekali, atau galat', () => {
    expect(renderToStaticMarkup(<CreateStaffForm />)).toContain('Buat akun')
    h.formState = { status: 'dibuat', username: 'sari', password: 'AbCdEfGh2345' }
    const ok = renderToStaticMarkup(<CreateStaffForm />)
    expect(ok).toContain('AbCdEfGh2345')
    expect(ok).toContain('sari')
    h.formState = { status: 'galat', pesan: 'Nama pengguna itu sudah dipakai.' }
    expect(renderToStaticMarkup(<CreateStaffForm />)).toContain('sudah dipakai')
  })
  it('form reset menampilkan sandi sementara baru', () => {
    h.formState = { status: 'direset', password: 'XyZxYz234567' }
    const html = renderToStaticMarkup(<ResetPasswordForm userId="u2" name="Budi" />)
    expect(html).toContain('XyZxYz234567')
    expect(html).toContain('name="userId"')
    h.formState = { status: 'galat', pesan: 'Akun tidak ditemukan.' }
    expect(renderToStaticMarkup(<ResetPasswordForm userId="u2" name="Budi" />)).toContain(
      'tidak ditemukan',
    )
  })
})

describe('createStaffAction', () => {
  it('ditolak tanpa izin; galat lain dilempar ulang', async () => {
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(createStaffAction(idle, form({ name: 'Sari', username: 'sari' }))).rejects.toThrow(
      'galat=izin',
    )
    h.authorize.mockRejectedValue(new Error('db'))
    await expect(createStaffAction(idle, form({ name: 'Sari', username: 'sari' }))).rejects.toThrow(
      'db',
    )
    expect(h.createStaffAccount).not.toHaveBeenCalled()
  })
  it('isian tidak valid → galat tanpa membuat akun', async () => {
    const bad: Record<string, string>[] = [
      { name: 'S', username: 'sari' },
      { name: 'Sari', username: 'a' },
      { name: 'Sari', username: 'sari dewi' },
      {},
    ]
    for (const o of bad) {
      const r = await createStaffAction(idle, form(o))
      expect(r.status).toBe('galat')
    }
    expect(h.createStaffAccount).not.toHaveBeenCalled()
  })
  it('nama pengguna dipakai → galat; berhasil → sandi dikembalikan dan audit hanya id', async () => {
    h.createStaffAccount.mockResolvedValueOnce({ status: 'username_taken' })
    expect(await createStaffAction(idle, form({ name: 'Sari', username: 'sari' }))).toEqual({
      status: 'galat',
      pesan: 'Nama pengguna itu sudah dipakai.',
    })
    expect(h.recordAudit).not.toHaveBeenCalled()

    h.createStaffAccount.mockResolvedValueOnce({
      status: 'ok',
      userId: 'u9',
      password: 'Sandi12345Ab',
    })
    const r = await createStaffAction(idle, form({ name: ' Sari Dewi ', username: ' SARI ' }))
    expect(r).toEqual({ status: 'dibuat', username: 'sari', password: 'Sandi12345Ab' })
    expect(h.createStaffAccount).toHaveBeenLastCalledWith({ name: 'Sari Dewi', username: 'sari' })
    expect(h.authorize).toHaveBeenCalledWith('user.manage', null)
    expect(revalidatePath).toHaveBeenCalledWith('/admin/pengurus')
    expect(h.recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'staff.created',
      targetType: 'user',
      targetId: 'u9',
    })
    expect(JSON.stringify(h.recordAudit.mock.calls)).not.toContain('Sandi12345Ab')
  })
})

describe('resetStaffPasswordAction', () => {
  it('tanpa izin ditolak; id kosong, akun tak ada, nonaktif → galat tanpa audit', async () => {
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(resetStaffPasswordAction(idle, form({ userId: 'u2' }))).rejects.toThrow(
      'galat=izin',
    )
    h.authorize.mockResolvedValue({ id: 'u1' })
    expect((await resetStaffPasswordAction(idle, form({}))).status).toBe('galat')
    h.resetStaffPassword.mockResolvedValueOnce({ status: 'no_user' })
    expect(await resetStaffPasswordAction(idle, form({ userId: 'x' }))).toMatchObject({
      pesan: 'Akun tidak ditemukan.',
    })
    h.resetStaffPassword.mockResolvedValueOnce({ status: 'disabled' })
    expect(await resetStaffPasswordAction(idle, form({ userId: 'u3' }))).toMatchObject({
      status: 'galat',
    })
    expect(h.recordAudit).not.toHaveBeenCalled()
  })
  it('berhasil → sandi baru dikembalikan, audit tanpa sandi', async () => {
    h.resetStaffPassword.mockResolvedValue({ status: 'ok', password: 'BaruBaru2345' })
    expect(await resetStaffPasswordAction(idle, form({ userId: 'u2' }))).toEqual({
      status: 'direset',
      password: 'BaruBaru2345',
    })
    expect(revalidatePath).toHaveBeenCalledWith('/admin/pengurus')
    // pemilik akun diberi tahu (sinyal keamanan); isinya tidak memuat sandi
    expect(notifyStaff).toHaveBeenCalledWith({
      kind: 'sandi_direset',
      branchId: null,
      toUserId: 'u2',
    })
    expect(JSON.stringify(notifyStaff.mock.calls)).not.toContain('BaruBaru2345')
    expect(h.recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'staff.password_reset',
      targetType: 'user',
      targetId: 'u2',
    })
  })
})

describe('setStaffDisabledAction', () => {
  it('tanpa izin dan id kosong ditolak', async () => {
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(setStaffDisabledAction(form({ userId: 'u2', disable: '1' }))).rejects.toThrow(
      'galat=izin',
    )
    h.authorize.mockResolvedValue({ id: 'u1' })
    await expect(setStaffDisabledAction(form({}))).rejects.toThrow('galat=akun')
    expect(h.setStaffDisabled).not.toHaveBeenCalled()
  })
  it('penolakan seam diteruskan sebagai kode galat tanpa audit', async () => {
    for (const [result, code] of [
      ['self', 'self'],
      ['last_admin', 'last_admin'],
      ['no_user', 'akun'],
    ] as const) {
      h.setStaffDisabled.mockResolvedValueOnce(result)
      await expect(setStaffDisabledAction(form({ userId: 'u2', disable: '1' }))).rejects.toThrow(
        `galat=${code}`,
      )
    }
    expect(h.recordAudit).not.toHaveBeenCalled()
  })
  it('menonaktifkan dan mengaktifkan lagi dicatat di audit', async () => {
    h.setStaffDisabled.mockResolvedValue('ok')
    await expect(setStaffDisabledAction(form({ userId: 'u2', disable: '1' }))).rejects.toThrow(
      'ok=nonaktif',
    )
    expect(h.setStaffDisabled).toHaveBeenLastCalledWith('u2', true, 'u1')
    await expect(setStaffDisabledAction(form({ userId: 'u2', disable: '0' }))).rejects.toThrow(
      'ok=aktif',
    )
    expect(h.setStaffDisabled).toHaveBeenLastCalledWith('u2', false, 'u1')
    expect(h.recordAudit.mock.calls.map((c) => c[0].action)).toEqual([
      'staff.disabled',
      'staff.enabled',
    ])
  })
})
