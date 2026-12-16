import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const saveWeekDraft = vi.fn()
const publishWeek = vi.fn()
const updateTag = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/weeks', () => ({
  getPrimaryBranchId: async () => 'b1',
  saveWeekDraft: (...a: unknown[]) => saveWeekDraft(...a),
  publishWeek: (...a: unknown[]) => publishWeek(...a),
}))
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
vi.mock('next/cache', () => ({ updateTag: (t: string) => updateTag(t) }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { ForbiddenError } from '@/lib/auth/authorize'
import { saveWeekAction } from './actions'

const MON = '2026-12-14'
function form(extra: Record<string, string> = {}) {
  const f = new FormData()
  const base = { startsOn: MON, s0_label: 'Raya', s0_time: '09:30', s0_theme: 'Tema', ...extra }
  for (const [k, v] of Object.entries(base)) f.set(k, v)
  return f
}

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    saveWeekDraft,
    publishWeek,
    updateTag,
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  authorize.mockResolvedValue({})
})

describe('saveWeekAction', () => {
  it('tanpa sesi → ke halaman masuk', async () => {
    getSession.mockResolvedValue(null)
    await expect(saveWeekAction(form())).rejects.toThrow('REDIRECT:/admin/masuk')
    expect(saveWeekDraft).not.toHaveBeenCalled()
  })

  it('tanpa cabang atau tanggal bukan Senin → galat, tidak menyimpan', async () => {
    getGrants.mockResolvedValue([])
    await expect(saveWeekAction(form())).rejects.toThrow('galat=cabang')
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    await expect(saveWeekAction(form({ startsOn: '2026-12-15' }))).rejects.toThrow('galat=cabang')
    expect(saveWeekDraft).not.toHaveBeenCalled()
  })

  it('simpan draf memerlukan announcement.write; tidak memicu publish/cache', async () => {
    await expect(saveWeekAction(form())).rejects.toThrow(`ok=draf`)
    expect(authorize).toHaveBeenCalledWith('announcement.write', 'b1')
    expect(saveWeekDraft).toHaveBeenCalledWith(
      'b1',
      MON,
      expect.objectContaining({ services: expect.any(Array) }),
    )
    expect(publishWeek).not.toHaveBeenCalled()
    expect(updateTag).not.toHaveBeenCalled()
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'week.draft_saved',
        targetId: MON,
        branchId: 'b1',
        actorUserId: 'u1',
      }),
    )
  })

  it('terbitkan memerlukan week.publish, membuang cache, dan tercatat', async () => {
    await expect(saveWeekAction(form({ intent: 'publish' }))).rejects.toThrow('ok=terbit')
    expect(authorize).toHaveBeenCalledWith('week.publish', 'b1')
    expect(publishWeek).toHaveBeenCalledWith('b1', MON)
    expect(updateTag).toHaveBeenCalledWith('home')
    expect(updateTag).toHaveBeenCalledWith('week:b1')
    expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'week.published' }))
  })

  it('tanpa izin → galat izin, tidak ada yang disimpan', async () => {
    authorize.mockRejectedValue(new ForbiddenError('week.publish'))
    await expect(saveWeekAction(form({ intent: 'publish' }))).rejects.toThrow('galat=izin')
    expect(saveWeekDraft).not.toHaveBeenCalled()
  })

  it('galat tak terduga dari authorize diteruskan', async () => {
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(saveWeekAction(form())).rejects.toThrow('DB mati')
  })

  it('isian tidak valid → galat isian, tidak menyimpan', async () => {
    await expect(saveWeekAction(form({ s0_time: 'salah' }))).rejects.toThrow('galat=isian')
    expect(saveWeekDraft).not.toHaveBeenCalled()
  })
})
