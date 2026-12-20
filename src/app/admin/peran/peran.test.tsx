import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const B1 = '123e4567-e89b-12d3-a456-426614174001'
const B2 = '123e4567-e89b-12d3-a456-426614174002'
const h = vi.hoisted(() => ({
  Forbidden: class Forbidden extends Error {},
  getSession: vi.fn(),
  getGrants: vi.fn(),
  listStaff: vi.fn(),
  addGrant: vi.fn(),
  removeGrant: vi.fn(),
  listBranches: vi.fn(),
  authorize: vi.fn(),
  recordAudit: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => h.getSession() }))
vi.mock('@/lib/data/grants', () => ({
  getGrants: (...a: unknown[]) => h.getGrants(...a),
  listStaff: () => h.listStaff(),
  addGrant: (...a: unknown[]) => h.addGrant(...a),
  removeGrant: (...a: unknown[]) => h.removeGrant(...a),
}))
vi.mock('@/lib/data/branches', () => ({ listBranches: () => h.listBranches() }))
vi.mock('@/lib/auth/authorize', () => ({
  authorize: (...a: unknown[]) => h.authorize(...a),
  ForbiddenError: h.Forbidden,
}))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => h.recordAudit(e) }))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

import PeranPage from './page'
import AturPeran from './[userId]/page'
import { grantRoleAction, revokeRoleAction } from './actions'

const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const sek = { userId: 'u2', role: 'secretary', branchId: B1 }

beforeEach(() => {
  for (const [k, m] of Object.entries(h))
    if (k !== 'Forbidden') (m as ReturnType<typeof vi.fn>).mockReset()
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  h.authorize.mockResolvedValue({ id: 'u1' })
  h.listBranches.mockResolvedValue([
    { id: B1, name: 'Pusat' },
    { id: B2, name: 'Timur' },
  ])
  h.addGrant.mockResolvedValue('ok')
  h.removeGrant.mockResolvedValue('ok')
  h.listStaff.mockResolvedValue([
    {
      userId: 'u1',
      name: 'Ani',
      email: 'a@x.test',
      grants: [{ role: 'church_admin', branchId: null }],
    },
    {
      userId: 'u2',
      name: 'Budi',
      email: 'b@x.test',
      grants: [
        { role: 'secretary', branchId: B1 },
        { role: 'pastor', branchId: 'cabang-hilang' },
      ],
    },
    { userId: 'u3', name: 'Cici', username: 'cici', disabled: true, email: 'c@x.test', grants: [] },
  ])
})

describe('grantRoleAction', () => {
  it('ditolak tanpa izin; galat lain dilempar ulang; tak menyentuh data', async () => {
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(grantRoleAction(form(sek))).rejects.toThrow('galat=izin')
    h.authorize.mockRejectedValue(new Error('db'))
    await expect(grantRoleAction(form(sek))).rejects.toThrow('db')
    expect(h.addGrant).not.toHaveBeenCalled()
  })
  it('isian salah: peran lain tanpa cabang, admin dengan cabang, cabang asing, peran tak dikenal', async () => {
    for (const o of [
      { userId: 'u2', role: 'secretary', branchId: '' },
      { userId: 'u2', role: 'church_admin', branchId: B1 },
      { userId: 'u2', role: 'secretary', branchId: '123e4567-e89b-12d3-a456-426614174999' },
      { userId: 'u2', role: 'hacker', branchId: B1 },
    ])
      await expect(grantRoleAction(form(o))).rejects.toThrow('galat=isian')
    expect(h.addGrant).not.toHaveBeenCalled()
  })
  it('memberi peran lalu mencatat audit hanya id dan kode peran', async () => {
    await expect(grantRoleAction(form(sek))).rejects.toThrow('ok=diberi')
    expect(h.authorize).toHaveBeenCalledWith('user.manage', null)
    expect(h.addGrant).toHaveBeenCalledWith('u2', { role: 'secretary', branchId: B1 }, 'u1')
    expect(h.recordAudit.mock.calls[0]![0]).toEqual({
      actorUserId: 'u1',
      action: 'role.granted',
      targetType: 'user',
      targetId: 'u2',
      branchId: B1,
      details: { role: 'secretary' },
    })
    await expect(
      grantRoleAction(form({ userId: 'u3', role: 'church_admin', branchId: '' })),
    ).rejects.toThrow('ok=diberi')
  })
  it('duplikat dan akun tak ada → galat tanpa audit', async () => {
    h.addGrant.mockResolvedValue('duplicate')
    await expect(grantRoleAction(form(sek))).rejects.toThrow('galat=sudah')
    h.addGrant.mockResolvedValue('no_user')
    await expect(grantRoleAction(form(sek))).rejects.toThrow('galat=akun')
    expect(h.recordAudit).not.toHaveBeenCalled()
  })
})

describe('revokeRoleAction', () => {
  it('ditolak tanpa izin dan isian salah', async () => {
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(revokeRoleAction(form(sek))).rejects.toThrow('galat=izin')
    h.authorize.mockResolvedValue({ id: 'u1' })
    await expect(revokeRoleAction(form({ userId: 'u2', role: 'x', branchId: '' }))).rejects.toThrow(
      'galat=isian',
    )
    expect(h.removeGrant).not.toHaveBeenCalled()
  })
  it('tidak bisa mencabut Admin Gereja milik sendiri', async () => {
    await expect(
      revokeRoleAction(form({ userId: 'u1', role: 'church_admin', branchId: '' })),
    ).rejects.toThrow('galat=diri')
    expect(h.removeGrant).not.toHaveBeenCalled()
  })
  it('admin terakhir, tidak ditemukan → galat tanpa audit', async () => {
    h.removeGrant.mockResolvedValue('last_admin')
    await expect(
      revokeRoleAction(form({ userId: 'u3', role: 'church_admin', branchId: '' })),
    ).rejects.toThrow('galat=terakhir')
    h.removeGrant.mockResolvedValue('not_found')
    await expect(revokeRoleAction(form(sek))).rejects.toThrow('galat=isian')
    expect(h.recordAudit).not.toHaveBeenCalled()
  })
  it('mencabut dan mencatat audit', async () => {
    await expect(revokeRoleAction(form(sek))).rejects.toThrow('ok=dicabut')
    expect(h.removeGrant).toHaveBeenCalledWith('u2', { role: 'secretary', branchId: B1 })
    expect(h.recordAudit.mock.calls[0]![0]).toMatchObject({
      action: 'role.revoked',
      targetId: 'u2',
      details: { role: 'secretary' },
    })
    // peran non-admin milik sendiri boleh dicabut
    await expect(
      revokeRoleAction(form({ userId: 'u1', role: 'secretary', branchId: B1 })),
    ).rejects.toThrow('ok=dicabut')
  })
})

describe('halaman peran', () => {
  const page = async (sp = {}) =>
    renderToStaticMarkup(await PeranPage({ searchParams: Promise.resolve(sp) }))
  it('tanpa sesi → masuk', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(PeranPage({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      'REDIRECT:/admin/masuk',
    )
  })
  it('hanya Admin Gereja', async () => {
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: B1 }])
    expect(await page()).toContain('hanya untuk Admin Gereja')
    expect(h.listStaff).not.toHaveBeenCalled()
  })
  it('daftar pengurus dengan peran, cabang, dan tombol', async () => {
    const html = await page()
    expect(html).toContain('Ani')
    expect(html).toContain('(Anda)')
    expect(html).toContain('Admin Gereja · Semua cabang')
    expect(html).toContain('Sekretaris · Pusat')
    expect(html).toContain('Gembala · Cabang lain')
    expect(html).toContain('Belum memegang peran')
    expect(html).toContain('href="/admin/peran/u2"')
    expect(html).toContain('Atur peran')
    expect(html).toContain('cici')
    expect(html).toContain('Nonaktif')
    expect(html).toContain('Akun pengurus')
  })
  it('pesan ok dan galat; kode galat asing → pesan isian', async () => {
    expect(await page({ ok: 'diberi' })).toContain('Peran diberikan')
    expect(await page({ ok: 'aneh' })).not.toContain('role="status"')
    expect(await page({ galat: 'terakhir' })).toContain('Admin Gereja terakhir')
    expect(await page({ galat: 'aneh' })).toContain('belum valid')
  })
})

describe('halaman atur peran satu akun', () => {
  const detail = async (userId = 'u2', sp = {}) =>
    renderToStaticMarkup(
      await AturPeran({ params: Promise.resolve({ userId }), searchParams: Promise.resolve(sp) }),
    )
  it('masuk dulu; hanya Admin Gereja; akun asing → 404', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(detail()).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: B1 }])
    expect(await detail()).toContain('hanya untuk Admin Gereja')
    h.getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    await expect(detail('tidak-ada')).rejects.toThrow('NOT_FOUND')
  })
  it('menampilkan peran, tombol cabut, dan formulir beri peran', async () => {
    const html = await detail('u2', { ok: 'diberi' })
    expect(html).toContain('Peran: Budi')
    expect(html).toContain('Sekretaris')
    expect(html).toContain('Cabang lain')
    expect(html).toContain('Cabut Sekretaris dari Budi')
    expect(html).toContain('Beri peran kepada Budi')
    expect(html).toContain('form-grid')
    expect(html).toContain('Peran diberikan')
    expect(await detail('u1', { galat: 'diri' })).toContain('(Anda)')
    expect(await detail('u3', { galat: 'aneh' })).toContain('Belum memegang peran')
  })
  it('aksi kembali ke halaman akun yang sama', async () => {
    await expect(grantRoleAction(form(sek))).rejects.toThrow('REDIRECT:/admin/peran/u2?ok=diberi')
    await expect(grantRoleAction(form({ role: 'secretary' }))).rejects.toThrow(
      'REDIRECT:/admin/peran?galat=isian',
    )
  })
})
