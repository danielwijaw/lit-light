import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const archiveMember = vi.fn()
const restoreMember = vi.fn()
const listArchived = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/members', () => ({
  archiveMember: (...a: unknown[]) => archiveMember(...a),
  restoreMember: (...a: unknown[]) => restoreMember(...a),
  listArchived: (...a: unknown[]) => listArchived(...a),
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
import { archiveMemberAction, restoreMemberAction } from './archive-actions'
import { ArchiveSection } from './ArchiveSection'
import ArsipJemaat from './arsip/page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    archiveMember,
    restoreMember,
    listArchived,
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
  authorize.mockResolvedValue({})
})

describe('archiveMemberAction', () => {
  const ok = (o: Record<string, string> = {}) =>
    form({ memberId: ID, reason: 'pindah', on: '2026-12-01', ...o })
  it('authz member.write → arsipkan → audit id + alasan saja', async () => {
    archiveMember.mockResolvedValue('ok')
    await expect(archiveMemberAction(ok())).rejects.toThrow(
      `REDIRECT:/admin/jemaat/${ID}?ok=diarsipkan`,
    )
    expect(authorize).toHaveBeenCalledWith('member.write', 'b1')
    expect(archiveMember).toHaveBeenCalledWith('b1', ID, { reason: 'pindah', on: '2026-12-01' })
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'member.archived',
      targetType: 'member',
      targetId: ID,
      branchId: 'b1',
      details: { reason: 'pindah' },
    })
  })
  it('isian tak sah tidak menyentuh data; hasil lain → galat; tanpa izin/sesi/id', async () => {
    for (const bad of [
      { reason: 'x' },
      { on: '2026-02-30' },
      { on: '' },
      { on: '1800-01-01' },
    ] as Record<string, string>[])
      await expect(archiveMemberAction(ok(bad))).rejects.toThrow('galat=isian#arsip')
    expect(archiveMember).not.toHaveBeenCalled()
    for (const [r, g] of [
      ['already', 'arsip'],
      ['not_found', 'isian'],
    ] as const) {
      archiveMember.mockResolvedValue(r)
      await expect(archiveMemberAction(ok())).rejects.toThrow(`galat=${g}#arsip`)
    }
    expect(recordAudit).not.toHaveBeenCalled()
    await expect(archiveMemberAction(form({ memberId: 'x' }))).rejects.toThrow(
      'REDIRECT:/admin/jemaat?galat=isian',
    )
    authorize.mockRejectedValue(new ForbiddenError('member.write'))
    await expect(archiveMemberAction(ok())).rejects.toThrow('galat=izin')
    getSession.mockResolvedValue(null)
    await expect(archiveMemberAction(ok())).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('restoreMemberAction', () => {
  it('pulihkan → audit; gagal → galat arsip; tanpa izin ditolak', async () => {
    restoreMember.mockResolvedValue('ok')
    await expect(restoreMemberAction(form({ memberId: ID }))).rejects.toThrow('?ok=dipulihkan')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'member.restored', targetId: ID }),
    )
    restoreMember.mockResolvedValue('not_archived')
    await expect(restoreMemberAction(form({ memberId: ID }))).rejects.toThrow('galat=arsip#arsip')
    await expect(restoreMemberAction(form({ memberId: 'bad' }))).rejects.toThrow('?galat=isian')
    authorize.mockRejectedValue(new ForbiddenError('member.write'))
    await expect(restoreMemberAction(form({ memberId: ID }))).rejects.toThrow('galat=izin')
  })
})

describe('ArchiveSection', () => {
  it('aktif: formulir alasan + tanggal bawaan hari ini; diarsipkan: catatan + tombol pulihkan', () => {
    const a = renderToStaticMarkup(
      <ArchiveSection memberId={ID} archive={null} today="2026-12-17" />,
    )
    expect(a).toContain('value="2026-12-17"')
    expect(a).toContain('Pindah ke gereja lain')
    expect(a).toContain('>Arsipkan<')
    const b = renderToStaticMarkup(
      <ArchiveSection
        memberId={ID}
        archive={{ on: '2026-11-01', reason: 'meninggal' }}
        today="x"
      />,
    )
    expect(b).toContain('Meninggal dunia (2026-11-01)')
    expect(b).toContain('Pulihkan ke daftar aktif')
    expect(b).not.toContain('name="reason"')
  })
})

describe('/admin/jemaat/arsip', () => {
  it('daftar arsip bertaut ke detail; kosong; tanpa izin; tanpa sesi', async () => {
    listArchived.mockResolvedValue([
      { id: ID, fullName: 'Budi', on: '2026-11-30', reason: 'pindah' },
    ])
    const html = renderToStaticMarkup(await ArsipJemaat({ searchParams: Promise.resolve({}) }))
    expect(html).toContain(`href="/admin/jemaat/${ID}#arsip"`)
    expect(html).toContain('Pindah ke gereja lain')
    expect(html).toContain('2026-11-30')
    listArchived.mockResolvedValue([])
    expect(
      renderToStaticMarkup(await ArsipJemaat({ searchParams: Promise.resolve({}) })),
    ).toContain('Belum ada jemaat yang diarsipkan')
    getGrants.mockResolvedValue([])
    expect(
      renderToStaticMarkup(await ArsipJemaat({ searchParams: Promise.resolve({}) })),
    ).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(ArsipJemaat({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      'REDIRECT:/admin/masuk',
    )
  })
})
