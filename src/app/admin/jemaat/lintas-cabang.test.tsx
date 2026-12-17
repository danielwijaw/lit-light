import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ids = vi.hoisted(() => ({
  B1: '00000000-0000-4000-8000-0000000000b1',
  B2: '00000000-0000-4000-8000-0000000000b2',
}))
const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const joinBranch = vi.fn()
const transferMember = vi.fn()
const setCookie = vi.fn()
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined, set: (...a: unknown[]) => setCookie(...a) }),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => ids.B1 }))
vi.mock('@/lib/data/branches', () => ({
  listBranches: async () => [
    { id: ids.B1, name: 'Pusat' },
    { id: ids.B2, name: 'Timur' },
  ],
}))
vi.mock('@/lib/data/members', () => ({
  joinBranch: (...a: unknown[]) => joinBranch(...a),
  transferMember: (...a: unknown[]) => transferMember(...a),
}))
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
import { BranchBar } from '../BranchBar'
import { selectBranchAction } from '../cabang-actions'
import { CrossBranch } from './CrossBranch'
import { joinBranchAction, transferMemberAction } from './cross-branch-actions'

const { B1, B2 } = ids
const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const admin = [{ role: 'church_admin' as const, branchId: null }]
const branches = [
  { id: B1, name: 'Pusat' },
  { id: B2, name: 'Timur' },
]

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    joinBranch,
    transferMember,
    setCookie,
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue(admin)
  authorize.mockResolvedValue({})
})

describe('selectBranchAction', () => {
  const sel = (o: Record<string, string>) => selectBranchAction(form(o))
  it('Admin memilih cabang nyata → cookie berisi id cabang saja', async () => {
    await expect(sel({ cabang: B2, kembali: '/admin/jemaat' })).rejects.toThrow(
      'REDIRECT:/admin/jemaat',
    )
    expect(setCookie).toHaveBeenCalledWith(
      'll_cabang',
      B2,
      expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/admin' }),
    )
  })
  it('cabang tak nyata tidak disimpan; jalur kembali tak aman diganti /admin', async () => {
    await expect(sel({ cabang: 'bukan-uuid', kembali: '//evil.example' })).rejects.toThrow(
      'REDIRECT:/admin',
    )
    await expect(
      sel({ cabang: '99999999-9999-4999-8999-999999999999', kembali: 'https://evil.example' }),
    ).rejects.toThrow('REDIRECT:/admin')
    expect(setCookie).not.toHaveBeenCalled()
  })
  it('bukan Admin Gereja diabaikan; tanpa sesi → masuk', async () => {
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: B1 }])
    await expect(sel({ cabang: B2, kembali: '/admin/jemaat' })).rejects.toThrow(
      'REDIRECT:/admin/jemaat',
    )
    expect(setCookie).not.toHaveBeenCalled()
    getSession.mockResolvedValue(null)
    await expect(sel({ cabang: B2 })).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('joinBranchAction', () => {
  const ok = (o: Record<string, string> = {}) =>
    form({ memberId: ID, to: B2, status: 'simpatisan', ...o })
  it('izin di kedua cabang → daftarkan → audit id + id cabang tujuan', async () => {
    joinBranch.mockResolvedValue('ok')
    await expect(joinBranchAction(ok())).rejects.toThrow(`REDIRECT:/admin/jemaat/${ID}?ok=cabang`)
    expect(authorize).toHaveBeenCalledWith('member.write', B1)
    expect(authorize).toHaveBeenCalledWith('member.write', B2)
    expect(joinBranch).toHaveBeenCalledWith(B1, ID, B2, 'simpatisan')
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'member.joined_branch',
      targetType: 'member',
      targetId: ID,
      branchId: B1,
      details: { to: B2 },
    })
  })
  it('input tak sah, cabang sama/tak nyata, tanpa izin di tujuan, hasil lain → galat tanpa efek', async () => {
    await expect(joinBranchAction(form({ memberId: 'x' }))).rejects.toThrow(
      'REDIRECT:/admin/jemaat?galat=isian',
    )
    await expect(joinBranchAction(ok({ to: 'bukan-uuid' }))).rejects.toThrow('galat=isian#cabang')
    await expect(joinBranchAction(ok({ status: 'x' }))).rejects.toThrow('galat=isian#cabang')
    await expect(joinBranchAction(ok({ to: B1 }))).rejects.toThrow('galat=tujuan#cabang')
    await expect(
      joinBranchAction(ok({ to: '99999999-9999-4999-8999-999999999999' })),
    ).rejects.toThrow('galat=tujuan#cabang')
    expect(joinBranch).not.toHaveBeenCalled()

    authorize.mockImplementation(async (_p: string, b: string) => {
      if (b === B2) throw new ForbiddenError('member.write')
    })
    await expect(joinBranchAction(ok())).rejects.toThrow('galat=izin#cabang')
    authorize.mockResolvedValue({})
    authorize.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('DB mati'))
    await expect(joinBranchAction(ok())).rejects.toThrow('DB mati')
    authorize.mockResolvedValue({})
    for (const [r, g] of [
      ['exists', 'ada'],
      ['not_found', 'isian'],
      ['already', 'arsip'],
    ] as const) {
      joinBranch.mockResolvedValue(r)
      await expect(joinBranchAction(ok())).rejects.toThrow(`galat=${g}#cabang`)
    }
    expect(recordAudit).not.toHaveBeenCalled()
  })
})

describe('transferMemberAction', () => {
  const ok = (o: Record<string, string> = {}) =>
    form({ memberId: ID, to: B2, on: '2026-12-01', ...o })
  it('pindahkan → audit → kembali ke daftar dengan pesan', async () => {
    transferMember.mockResolvedValue('ok')
    await expect(transferMemberAction(ok())).rejects.toThrow('REDIRECT:/admin/jemaat?ok=dipindah')
    expect(transferMember).toHaveBeenCalledWith(B1, ID, B2, '2026-12-01')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'member.transferred', targetId: ID, details: { to: B2 } }),
    )
  })
  it('input tak sah dan hasil gagal → galat; Sekretaris satu cabang ditolak di tujuan', async () => {
    await expect(transferMemberAction(form({ memberId: 'x' }))).rejects.toThrow(
      'REDIRECT:/admin/jemaat?galat=isian',
    )
    await expect(transferMemberAction(ok({ on: '2026-02-30' }))).rejects.toThrow(
      'galat=isian#cabang',
    )
    transferMember.mockResolvedValue('exists')
    await expect(transferMemberAction(ok())).rejects.toThrow('galat=ada#cabang')
    expect(recordAudit).not.toHaveBeenCalled()
    authorize.mockImplementation(async (_p: string, b: string) => {
      if (b === B2) throw new ForbiddenError('member.write')
    })
    await expect(transferMemberAction(ok())).rejects.toThrow('galat=izin#cabang')
    expect(transferMember).toHaveBeenCalledTimes(1)
  })
})

describe('CrossBranch', () => {
  it('daftar keanggotaan + dua formulir bila ada cabang tujuan', () => {
    const html = renderToStaticMarkup(
      <CrossBranch
        memberId={ID}
        branches={branches}
        memberships={[
          { branchId: B1, status: 'tetap', archived: false },
          { branchId: B2, status: 'simpatisan', archived: true },
        ]}
        targets={[branches[1]]}
        today="2026-12-17"
      />,
    )
    expect(html).toContain('Pusat — Jemaat tetap')
    expect(html).toContain('Timur — Simpatisan (diarsipkan)')
    expect(html).toContain('Daftarkan juga di cabang lain')
    expect(html).toContain('Pindahkan ke cabang lain')
    expect(html).toContain('value="2026-12-17"')
  })
  it('tanpa tujuan: hanya daftar', () => {
    const html = renderToStaticMarkup(
      <CrossBranch
        memberId={ID}
        branches={branches}
        memberships={[{ branchId: 'x', status: 'tetap', archived: false }]}
        targets={[]}
        today="x"
      />,
    )
    expect(html).toContain('Cabang — Jemaat tetap')
    expect(html).not.toContain('Pindahkan ke cabang lain')
  })
})

describe('BranchBar', () => {
  it('hanya untuk Admin Gereja dengan ≥2 cabang', () => {
    const show = renderToStaticMarkup(
      <BranchBar grants={admin} branches={branches} current={B2} back="/admin/jemaat" />,
    )
    expect(show).toContain('Cabang yang dikelola')
    expect(show).toContain('name="kembali" value="/admin/jemaat"')
    const sec = [{ role: 'secretary' as const, branchId: B1 }]
    expect(
      renderToStaticMarkup(
        <BranchBar grants={sec} branches={branches} current={B1} back="/admin" />,
      ),
    ).toBe('')
    expect(
      renderToStaticMarkup(
        <BranchBar grants={admin} branches={[branches[0]]} current={B1} back="/admin" />,
      ),
    ).toBe('')
  })
})
