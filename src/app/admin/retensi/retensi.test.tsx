import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  Forbidden: class Forbidden extends Error {},
  getSession: vi.fn(),
  getGrants: vi.fn(),
  managedBranchId: vi.fn(),
  authorize: vi.fn(),
  saveRetention: vi.fn(),
  getRetention: vi.fn(),
  recordAudit: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => h.getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: (...a: unknown[]) => h.getGrants(...a) }))
vi.mock('@/lib/auth/branch', () => ({
  managedBranchId: (...a: unknown[]) => h.managedBranchId(...a),
}))
vi.mock('@/lib/auth/authorize', () => ({
  authorize: (...a: unknown[]) => h.authorize(...a),
  ForbiddenError: h.Forbidden,
}))
vi.mock('@/lib/data/retention', () => ({
  saveRetention: (...a: unknown[]) => h.saveRetention(...a),
  getRetention: (...a: unknown[]) => h.getRetention(...a),
}))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => h.recordAudit(e) }))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
}))

import RetensiPage from './page'
import { saveRetentionAction } from './actions'

const R = {
  guestMonths: 6,
  prayerClosedDays: 30,
  prayerOpenMonths: 9,
  requestClosedDays: 45,
  requestOpenMonths: 8,
}
const form = (o: Record<string, unknown> = R) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, String(v))
  return f
}
const admin = [{ role: 'church_admin', branchId: null }]

beforeEach(() => {
  for (const [k, m] of Object.entries(h))
    if (k !== 'Forbidden') (m as ReturnType<typeof vi.fn>).mockReset()
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.getGrants.mockResolvedValue(admin)
  h.managedBranchId.mockResolvedValue('b1')
  h.getRetention.mockResolvedValue(R)
})

describe('saveRetentionAction', () => {
  it('tanpa sesi → masuk; tanpa cabang atau tanpa izin → galat izin', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(saveRetentionAction(form())).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.managedBranchId.mockResolvedValue(null)
    await expect(saveRetentionAction(form())).rejects.toThrow('galat=izin')
    h.managedBranchId.mockResolvedValue('b1')
    h.authorize.mockRejectedValue(new h.Forbidden())
    await expect(saveRetentionAction(form())).rejects.toThrow('galat=izin')
    h.authorize.mockRejectedValue(new Error('db'))
    await expect(saveRetentionAction(form())).rejects.toThrow('db')
    expect(h.saveRetention).not.toHaveBeenCalled()
  })
  it('isian di luar batas ditolak', async () => {
    await expect(saveRetentionAction(form({ ...R, guestMonths: 99 }))).rejects.toThrow(
      'galat=isian',
    )
    expect(h.saveRetention).not.toHaveBeenCalled()
  })
  it('menyimpan dan mencatat audit tanpa data pribadi', async () => {
    await expect(saveRetentionAction(form())).rejects.toThrow('ok=1')
    expect(h.authorize).toHaveBeenCalledWith('user.manage', 'b1')
    expect(h.saveRetention).toHaveBeenCalledWith('b1', R)
    const e = h.recordAudit.mock.calls[0]![0]
    expect(e.action).toMatch(/^[a-z]+(\.[a-z_]+)+$/)
    expect(e).toMatchObject({ actorUserId: 'u1', branchId: 'b1', details: R })
  })
})

describe('halaman retensi', () => {
  const page = async (sp = {}) =>
    renderToStaticMarkup(await RetensiPage({ searchParams: Promise.resolve(sp) }))
  it('tanpa sesi → masuk', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(RetensiPage({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      'REDIRECT:/admin/masuk',
    )
  })
  it('hanya Admin Gereja', async () => {
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await page()).toContain('hanya untuk Admin Gereja')
    h.managedBranchId.mockResolvedValue(null)
    expect(await page()).toContain('hanya untuk Admin Gereja')
  })
  it('menampilkan nilai sekarang, pesan tersimpan dan galat', async () => {
    const html = await page({ ok: '1' })
    expect(html).toContain('value="6"')
    expect(html).toContain('Tersimpan')
    expect(await page({ galat: 'izin' })).toContain('tidak punya izin')
    expect(await page({ galat: 'isian' })).toContain('belum valid')
  })
})
