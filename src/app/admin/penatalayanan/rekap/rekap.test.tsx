import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const listAllMembers = vi.fn()
const blockedInRange = vi.fn()
const m = vi.hoisted(() => ({
  listRoles: vi.fn(),
  listPool: vi.fn(),
  listAssignmentsRange: vi.fn(),
  listOpenSwaps: vi.fn(),
  rejectSwap: vi.fn(),
  replaceAssignment: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/members', () => ({ listAllMembers: (...a: unknown[]) => listAllMembers(...a) }))
vi.mock('@/lib/data/devices', () => ({ blockedInRange: (...a: unknown[]) => blockedInRange(...a) }))
vi.mock('@/lib/data/ministry', () =>
  Object.fromEntries(Object.entries(m).map(([k, f]) => [k, (...a: unknown[]) => f(...a)])),
)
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

import { rejectSwapAction, replaceAction } from './actions'
import Rekap from './page'

const R = '11111111-1111-4111-8111-111111111111'
const P = '22222222-2222-4222-8222-222222222222'
const Q = '33333333-3333-4333-8333-333333333333'
const A1 = '44444444-4444-4444-8444-444444444444'
const A2 = '55555555-5555-4555-8555-555555555555'
const A3 = '66666666-6666-4666-8666-666666666666'
const A4 = '77777777-7777-4777-8777-777777777777'
const S = '88888888-8888-4888-8888-888888888888'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const row = (id: string, memberId: string, status: string, serviceDate = '2026-12-20') => ({
  id,
  roleId: R,
  memberId,
  serviceDate,
  status,
})
const page = async (q = {}) =>
  renderToStaticMarkup(await Rekap({ searchParams: Promise.resolve(q) }))

beforeEach(() => {
  for (const f of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    listAllMembers,
    blockedInRange,
    ...Object.values(m),
  ])
    f.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
  authorize.mockResolvedValue({})
  listAllMembers.mockResolvedValue([
    { id: P, fullName: 'Budi Santoso' },
    { id: Q, fullName: 'Ani Wijaya' },
    { id: 'p3', fullName: 'Cici Lestari' },
  ])
  m.listRoles.mockResolvedValue([{ id: R, name: 'Singer', headcount: 2 }])
  m.listPool.mockResolvedValue({ [R]: [P, Q, 'p3'] })
  m.listAssignmentsRange.mockResolvedValue([])
  m.listOpenSwaps.mockResolvedValue([])
  blockedInRange.mockResolvedValue({})
})

describe('aksi rekap', () => {
  it('ganti petugas: audit hanya id; hasil ditolak → pesan', async () => {
    m.replaceAssignment.mockResolvedValue('ok')
    await expect(replaceAction(form({ assignmentId: A1, memberId: Q }))).rejects.toThrow(
      'ok=diganti',
    )
    expect(m.replaceAssignment).toHaveBeenCalledWith('b1', A1, Q)
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'ministry.replaced',
      targetType: 'ministry_assignment',
      targetId: A1,
      branchId: 'b1',
    })
    for (const [r, galat] of [
      ['not_found', 'isian'],
      ['not_in_pool', 'bukan_tim'],
      ['already', 'sudah'],
    ] as const) {
      m.replaceAssignment.mockResolvedValue(r)
      await expect(replaceAction(form({ assignmentId: A1, memberId: Q }))).rejects.toThrow(
        `galat=${galat}`,
      )
    }
    await expect(replaceAction(form({ assignmentId: 'x', memberId: Q }))).rejects.toThrow(
      'galat=isian',
    )
    getGrants.mockResolvedValue([])
    await expect(replaceAction(form({ assignmentId: A1, memberId: Q }))).rejects.toThrow(
      'galat=izin',
    )
  })
  it('tolak permintaan tukar', async () => {
    m.rejectSwap.mockResolvedValue(true)
    await expect(rejectSwapAction(form({ swapId: S }))).rejects.toThrow('ok=ditolak')
    expect(m.rejectSwap).toHaveBeenCalledWith('b1', S)
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ministry.swap_rejected', targetId: S }),
    )
    await expect(rejectSwapAction(form({ swapId: 'x' }))).rejects.toThrow('galat=isian')
    m.rejectSwap.mockResolvedValue(false)
    await expect(rejectSwapAction(form({ swapId: S }))).rejects.toThrow('galat=isian')
  })
})

describe('halaman rekap', () => {
  it('tiga kelompok; pilihan pengganti membuang yang sudah bertugas dan menandai berhalangan; ditukar disembunyikan', async () => {
    m.listAssignmentsRange.mockResolvedValue([
      row(A1, P, 'pending'), // belum konfirmasi
      row(A2, Q, 'declined'), // perlu pengganti
      row(A3, 'p3', 'accepted'), // sudah beres: tidak tampil
      row(A4, P, 'pending', '2026-12-27'), // permintaan tukar
      row('old', P, 'swapped', '2026-12-27'),
    ])
    m.listOpenSwaps.mockResolvedValue([{ id: S, assignmentId: A4 }])
    blockedInRange.mockResolvedValue({ '2026-12-27': [Q] })
    const html = await page({ ok: 'diganti' })
    expect(html).toContain('Permintaan tukar (1)')
    expect(html).toContain('Berhalangan, perlu pengganti (1)')
    expect(html).toContain('Belum konfirmasi (1)')
    expect(html).toContain('Petugas diganti')
    expect(html).toContain(`value="${S}"`)
    // tukar 27 Des: Budi sudah bertugas (dikeluarkan), Ani berhalangan, Cici tersedia
    const swapBlock = html.slice(
      html.indexOf('Permintaan tukar (1)'),
      html.indexOf('Berhalangan, perlu pengganti'),
    )
    expect(swapBlock).toContain('Ani Wijaya (berhalangan)')
    expect(swapBlock).toContain('Cici Lestari')
    expect(swapBlock).not.toContain('Budi Santoso</option>')
    expect(m.listAssignmentsRange).toHaveBeenCalledWith(
      'b1',
      expect.any(String),
      expect.any(String),
    )
    // yang sudah menjawab bersedia tidak muncul sebagai belum konfirmasi
    expect(html.slice(html.indexOf('Belum konfirmasi (1)'))).not.toContain('Cici Lestari ·')
  })
  it('kosong; tim habis; tanpa izin/sesi; pesan galat', async () => {
    const html = await page({ galat: 'bukan_tim' })
    expect(html).toContain('Tidak ada permintaan')
    expect(html).toContain('Semua sudah menjawab')
    expect(html).toContain('Pengganti harus anggota tim')
    m.listPool.mockResolvedValue({ [R]: [P] })
    m.listAssignmentsRange.mockResolvedValue([row(A2, P, 'declined')])
    expect(await page()).toContain('Tidak ada anggota tim yang tersedia')
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await page()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(page()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})
