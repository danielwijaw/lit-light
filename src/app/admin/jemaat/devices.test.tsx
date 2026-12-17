import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const getMember = vi.fn()
const createLink = vi.fn()
const revokeDevice = vi.fn()
const setCookie = vi.fn()
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined, set: (...a: unknown[]) => setCookie(...a) }),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/members', () => ({ getMember: (...a: unknown[]) => getMember(...a) }))
vi.mock('@/lib/data/devices', () => ({
  createLink: (...a: unknown[]) => createLink(...a),
  revokeDevice: (...a: unknown[]) => revokeDevice(...a),
}))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { createDeviceLinkAction, revokeDeviceAction } from './device-actions'
import { DevicesSection } from './DevicesSection'

const M = '11111111-1111-4111-8111-111111111111'
const D = '22222222-2222-4222-8222-222222222222'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}

beforeEach(() => {
  for (const f of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    getMember,
    createLink,
    revokeDevice,
    setCookie,
  ])
    f.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
  authorize.mockResolvedValue({})
  getMember.mockResolvedValue({ id: M, archive: null, anonymizedAt: null })
  createLink.mockResolvedValue({ token: 'TOKEN', expiresAt: 'x' })
})

describe('aksi tautan & perangkat (pengurus)', () => {
  it('buat tautan: izin member.write, token hanya di cookie singkat httpOnly, audit tanpa token/nama', async () => {
    await expect(createDeviceLinkAction(form({ memberId: M }))).rejects.toThrow(
      `REDIRECT:/admin/jemaat/${M}?ok=tautan#perangkat`,
    )
    expect(authorize).toHaveBeenCalledWith('member.write', 'b1')
    expect(createLink).toHaveBeenCalledWith('b1', M, 'u1')
    expect(setCookie).toHaveBeenCalledWith(
      'll_tautan_baru',
      `${M}.TOKEN`,
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'strict',
        path: '/admin/jemaat',
        maxAge: 120,
      }),
    )
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'device.link_created',
      targetType: 'member',
      targetId: M,
      branchId: 'b1',
    })
    expect(JSON.stringify(recordAudit.mock.calls)).not.toContain('TOKEN')
  })
  it('menolak id ngawur, jemaat tak ada/diarsipkan/dianonimkan', async () => {
    await expect(createDeviceLinkAction(form({ memberId: 'x' }))).rejects.toThrow(
      'REDIRECT:/admin/jemaat?galat=isian',
    )
    for (const m of [
      null,
      { archive: { on: 'x' }, anonymizedAt: null },
      { archive: null, anonymizedAt: 'x' },
    ]) {
      getMember.mockResolvedValue(m)
      await expect(createDeviceLinkAction(form({ memberId: M }))).rejects.toThrow('galat=isian')
    }
    expect(createLink).not.toHaveBeenCalled()
  })
  it('cabut perangkat per cabang', async () => {
    revokeDevice.mockResolvedValue(true)
    await expect(revokeDeviceAction(form({ memberId: M, deviceId: D }))).rejects.toThrow(
      'ok=dicabut#perangkat',
    )
    expect(revokeDevice).toHaveBeenCalledWith('b1', M, D)
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'device.revoked', targetId: M }),
    )
    await expect(revokeDeviceAction(form({ memberId: M, deviceId: 'x' }))).rejects.toThrow(
      'galat=isian',
    )
    revokeDevice.mockResolvedValue(false)
    await expect(revokeDeviceAction(form({ memberId: M, deviceId: D }))).rejects.toThrow(
      'galat=isian#perangkat',
    )
  })
  it('tanpa izin → galat=izin', async () => {
    getGrants.mockResolvedValue([])
    await expect(createDeviceLinkAction(form({ memberId: M }))).rejects.toThrow('galat=izin')
  })
})

describe('DevicesSection', () => {
  const dev = [{ id: D, createdAt: '2026-12-10T03:00:00.000Z' }]
  it('tanpa tautan baru & tanpa perangkat', () => {
    const html = renderToStaticMarkup(
      <DevicesSection memberId={M} devices={[]} link={null} wa={null} />,
    )
    expect(html).toContain('Belum ada HP yang tersambung')
    expect(html).toContain('Buat tautan sambung HP')
    expect(html).not.toContain('wa.me')
  })
  it('tautan baru → tombol WhatsApp ke nomor jemaat dengan pesan berisi tautan; daftar perangkat', () => {
    const link = 'https://gereja.example/tautan/TOKEN'
    const html = renderToStaticMarkup(
      <DevicesSection memberId={M} devices={dev} link={link} wa="628123" />,
    )
    expect(html).toContain('href="https://wa.me/628123?text=')
    expect(html).toContain(encodeURIComponent(link))
    expect(html).toContain('Kirim lewat WhatsApp')
    expect(html).toContain('HP tersambung sejak 2026-12-10')
    expect(
      renderToStaticMarkup(<DevicesSection memberId={M} devices={[]} link={link} wa={null} />),
    ).toContain('href="https://wa.me/?text=')
  })
})
