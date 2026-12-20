import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const B1 = '123e4567-e89b-12d3-a456-426614174001'
const h = vi.hoisted(() => ({
  getSession: vi.fn(),
  getGrants: vi.fn(),
  listStaff: vi.fn(),
  listBranches: vi.fn(),
  listAudit: vi.fn(),
  countAudit: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => h.getSession() }))
vi.mock('@/lib/data/grants', () => ({
  getGrants: (...a: unknown[]) => h.getGrants(...a),
  listStaff: () => h.listStaff(),
}))
vi.mock('@/lib/data/branches', () => ({ listBranches: () => h.listBranches() }))
vi.mock('@/lib/data/audit', () => ({
  listAudit: (...a: unknown[]) => h.listAudit(...a),
  countAudit: () => h.countAudit(),
}))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
}))

import LogAktivitas from './page'

const page = async (sp: { hal?: string } = {}) =>
  renderToStaticMarkup(await LogAktivitas({ searchParams: Promise.resolve(sp) }))

beforeEach(() => {
  for (const m of Object.values(h)) m.mockReset()
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  h.listStaff.mockResolvedValue([{ userId: 'u1', name: 'Ani', grants: [] }])
  h.listBranches.mockResolvedValue([{ id: B1, name: 'Pusat' }])
  h.countAudit.mockResolvedValue(0)
  h.listAudit.mockResolvedValue([])
})

describe('/admin/aktivitas', () => {
  it('wajib masuk dan hanya Admin Gereja', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(page()).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u2' } })
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: B1 }])
    expect(await page()).toContain('hanya untuk Admin Gereja')
    expect(h.listAudit).not.toHaveBeenCalled()
  })

  it('kosong: pesan belum ada aktivitas', async () => {
    expect(await page()).toContain('Belum ada aktivitas tercatat')
  })

  it('tabel memuat pelaku, aksi, sasaran, cabang, dan waktu WIB', async () => {
    h.countAudit.mockResolvedValue(2)
    h.listAudit.mockResolvedValue([
      {
        at: '2026-12-16T10:05:00.000Z',
        actorUserId: 'u1',
        action: 'role.granted',
        targetType: 'user',
        targetId: 'u2',
        branchId: B1,
      },
      {
        at: '2026-12-16T09:00:00.000Z',
        actorUserId: null,
        action: 'auth.login_failed',
        targetType: null,
        targetId: null,
        branchId: null,
      },
    ])
    const html = await page()
    expect(html).toContain('17.05 WIB')
    expect(html).toContain('Ani')
    expect(html).toContain('role.granted')
    expect(html).toContain('Pusat')
    expect(html).toContain('Sistem / tamu')
    expect(html).toContain('Menampilkan 1–2 dari 2 aktivitas')
    expect(h.listAudit).toHaveBeenCalledWith(20, 0)
  })

  it('halaman dijepit, pelaku/cabang asing diberi nama umum, nomor halaman tampil', async () => {
    h.countAudit.mockResolvedValue(45)
    h.listAudit.mockResolvedValue([
      {
        at: '2026-12-16T10:05:00.000Z',
        actorUserId: 'hilang',
        action: 'a.b',
        targetType: null,
        targetId: null,
        branchId: 'cabang-hilang',
      },
    ])
    const html = await page({ hal: '99' })
    expect(h.listAudit).toHaveBeenCalledWith(20, 40)
    expect(html).toContain('Akun lain')
    expect(html).toContain('Cabang lain')
    expect(html).toContain('href="/admin/aktivitas?hal=2"')
    await page({ hal: 'x' })
    expect(h.listAudit).toHaveBeenLastCalledWith(20, 0)
  })
})
