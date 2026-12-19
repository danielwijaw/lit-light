import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  claimJobRun: vi.fn(),
  restoreReferencedMedia: vi.fn(),
  markOrphanMedia: vi.fn(),
  listExpiredMedia: vi.fn(),
  deleteMediaRow: vi.fn(),
  notifyStaff: vi.fn(),
  recordAudit: vi.fn(),
  remove: vi.fn(),
}))
vi.mock('@/lib/data/job-runs', () => ({ claimJobRun: (...a: unknown[]) => h.claimJobRun(...a) }))
vi.mock('@/lib/data/media', () => ({
  restoreReferencedMedia: () => h.restoreReferencedMedia(),
  markOrphanMedia: (...a: unknown[]) => h.markOrphanMedia(...a),
  listExpiredMedia: (...a: unknown[]) => h.listExpiredMedia(...a),
  deleteMediaRow: (id: string) => h.deleteMediaRow(id),
}))
vi.mock('@/lib/notifications/notify', () => ({ notifyStaff: (a: unknown) => h.notifyStaff(a) }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => h.recordAudit(e) }))
vi.mock('@/lib/storage', () => ({ getStorage: () => ({ remove: (k: string) => h.remove(k) }) }))

import { GRACE_MS, MIN_AGE_MS, runMediaSweep, SWEEP_EVERY_MS } from './sweep'

const NOW = new Date('2026-12-20T05:00:00Z')
beforeEach(() => {
  for (const f of Object.values(h)) f.mockReset()
  h.claimJobRun.mockResolvedValue(true)
  h.restoreReferencedMedia.mockResolvedValue(0)
  h.markOrphanMedia.mockResolvedValue(0)
  h.listExpiredMedia.mockResolvedValue([])
})

describe('runMediaSweep', () => {
  it('belum waktunya: tidak menyentuh apa pun', async () => {
    h.claimJobRun.mockResolvedValue(false)
    expect(await runMediaSweep(NOW)).toEqual({ ran: false, restored: 0, marked: 0, deleted: 0 })
    expect(h.claimJobRun).toHaveBeenCalledWith('media_sweep', NOW, SWEEP_EVERY_MS)
    expect(h.markOrphanMedia).not.toHaveBeenCalled()
  })

  it('tak ada yang perlu dilakukan: tanpa notifikasi dan audit', async () => {
    expect(await runMediaSweep(NOW)).toEqual({ ran: true, restored: 0, marked: 0, deleted: 0 })
    expect(h.notifyStaff).not.toHaveBeenCalled()
    expect(h.recordAudit).not.toHaveBeenCalled()
  })

  it('memulihkan, menghapus yang kedaluwarsa, menandai yang baru, memberi tahu, mengaudit jumlah saja', async () => {
    h.restoreReferencedMedia.mockResolvedValue(1)
    h.listExpiredMedia.mockResolvedValue([
      { id: 'a', key: 'ka' },
      { id: 'b', key: 'kb' },
    ])
    h.markOrphanMedia.mockResolvedValue(2)
    expect(await runMediaSweep(NOW)).toEqual({ ran: true, restored: 1, marked: 2, deleted: 2 })
    expect(h.listExpiredMedia).toHaveBeenCalledWith(NOW, GRACE_MS)
    expect(h.markOrphanMedia).toHaveBeenCalledWith(NOW, MIN_AGE_MS)
    expect(h.remove.mock.calls).toEqual([['ka'], ['kb']])
    expect(h.deleteMediaRow.mock.calls).toEqual([['a'], ['b']])
    expect(h.notifyStaff).toHaveBeenCalledWith({
      kind: 'gambar_akan_dihapus',
      branchId: null,
      now: NOW,
    })
    expect(h.recordAudit).toHaveBeenCalledWith({
      actorUserId: null,
      action: 'media.swept',
      details: { restored: 1, marked: 2, deleted: 2 },
    })
  })

  it('gagal menghapus dari penyimpanan: baris dibiarkan untuk putaran berikutnya', async () => {
    h.listExpiredMedia.mockResolvedValue([
      { id: 'a', key: 'ka' },
      { id: 'b', key: 'kb' },
    ])
    h.remove.mockRejectedValueOnce(new Error('putus')).mockResolvedValueOnce(undefined)
    const r = await runMediaSweep(NOW)
    expect(r.deleted).toBe(1)
    expect(h.deleteMediaRow.mock.calls).toEqual([['b']])
    expect(h.notifyStaff).not.toHaveBeenCalled()
  })
})
