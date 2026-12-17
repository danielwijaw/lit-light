import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const listGuests = vi.fn()
const setGuestStatus = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/guests', () => ({
  listGuests: (...a: unknown[]) => listGuests(...a),
  setGuestStatus: (...a: unknown[]) => setGuestStatus(...a),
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

import { ForbiddenError } from '@/lib/auth/authorize'
import { setGuestStatusAction } from './actions'
import AntreanTamu from './page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const render = async (q: Record<string, string> = {}) =>
  renderToStaticMarkup(await AntreanTamu({ searchParams: Promise.resolve(q) }))
const guest = (over = {}) => ({
  id: ID,
  nickname: 'Budi',
  wa: '628123456789',
  companions: 'istri',
  interests: ['komsel'],
  status: 'baru',
  createdAt: new Date().toISOString(),
  contactedAt: null,
  ...over,
})

beforeEach(() => {
  for (const m of [getSession, getGrants, listGuests, setGuestStatus, authorize, recordAudit])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
  listGuests.mockResolvedValue([])
  authorize.mockResolvedValue({})
  setGuestStatus.mockResolvedValue(true)
})

describe('/admin/tamu', () => {
  it('tanpa sesi → masuk', async () => {
    getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('tanpa izin (bendahara) atau tanpa cabang → pesan, tanpa membaca data', async () => {
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await render()).toContain('belum diizinkan')
    getGrants.mockResolvedValue([])
    expect(await render()).toContain('belum diizinkan')
    expect(listGuests).not.toHaveBeenCalled()
  })
  it('antrean kosong', async () => {
    expect(await render()).toContain('Belum ada tamu')
  })
  it('menampilkan tamu, sapa WA, tombol status; yang selesai disembunyikan; galat tampil', async () => {
    listGuests.mockResolvedValue([
      guest(),
      guest({ id: 'x', nickname: 'Sudah', status: 'selesai' }),
      guest({
        id: 'y',
        nickname: 'Lama',
        wa: '',
        companions: '',
        interests: [],
        createdAt: '2020-01-01T00:00:00Z',
      }),
    ])
    const html = await render({ galat: 'izin' })
    expect(html).toContain('Budi')
    expect(html).toContain('https://wa.me/628123456789')
    expect(html).toContain('Datang dengan: istri')
    expect(html).toContain('Ingin ikut komsel')
    expect(html).toContain('Tandai: Sudah dihubungi')
    expect(html).not.toContain('Sudah<')
    expect(html).toContain('belum dihubungi')
    expect(html).toContain('role="alert"')
    expect(await render({ galat: 'aneh' })).toContain('Terjadi kesalahan')
  })
})

describe('setGuestStatusAction', () => {
  it('mengubah status dan mencatat audit tanpa data pribadi', async () => {
    await expect(setGuestStatusAction(form({ id: ID, status: 'dihubungi' }))).rejects.toThrow(
      'REDIRECT:/admin/tamu',
    )
    expect(authorize).toHaveBeenCalledWith('guest.manage', 'b1')
    expect(setGuestStatus).toHaveBeenCalledWith('b1', ID, 'dihubungi')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'guest.status_changed',
        targetId: ID,
        details: { status: 'dihubungi' },
      }),
    )
  })
  it('tanpa sesi / tanpa cabang / tanpa izin', async () => {
    getSession.mockResolvedValue(null)
    await expect(setGuestStatusAction(form({}))).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([])
    await expect(setGuestStatusAction(form({ id: ID, status: 'selesai' }))).rejects.toThrow(
      'galat=izin',
    )
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    authorize.mockRejectedValue(new ForbiddenError('guest.manage'))
    await expect(setGuestStatusAction(form({ id: ID, status: 'selesai' }))).rejects.toThrow(
      'galat=izin',
    )
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(setGuestStatusAction(form({ id: ID, status: 'selesai' }))).rejects.toThrow(
      'DB mati',
    )
    expect(setGuestStatus).not.toHaveBeenCalled()
  })
  it('id/status tidak valid atau tamu tak ditemukan → galat isian', async () => {
    await expect(
      setGuestStatusAction(form({ id: 'bukan-uuid', status: 'selesai' })),
    ).rejects.toThrow('galat=isian')
    await expect(setGuestStatusAction(form({ id: ID, status: 'hapus' }))).rejects.toThrow(
      'galat=isian',
    )
    setGuestStatus.mockResolvedValue(false)
    await expect(setGuestStatusAction(form({ id: ID, status: 'selesai' }))).rejects.toThrow(
      'galat=isian',
    )
    expect(recordAudit).not.toHaveBeenCalled()
  })
})
