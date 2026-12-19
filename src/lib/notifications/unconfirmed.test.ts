import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  listUnconfirmedByBranch: vi.fn(),
  claimDispatch: vi.fn(),
  releaseDispatch: vi.fn(),
  notifyStaff: vi.fn(),
}))
vi.mock('@/lib/data/ministry', () => ({
  listUnconfirmedByBranch: (...a: unknown[]) => h.listUnconfirmedByBranch(...a),
}))
vi.mock('@/lib/data/push', () => ({
  claimDispatch: (...a: unknown[]) => h.claimDispatch(...a),
  releaseDispatch: (...a: unknown[]) => h.releaseDispatch(...a),
}))
vi.mock('./notify', () => ({ notifyStaff: (...a: unknown[]) => h.notifyStaff(...a) }))

import { notifyUnconfirmedRosters } from './unconfirmed'

const NOW = new Date('2026-12-17T22:00:00Z') // 05.00 WIB Jumat 18 Des
beforeEach(() => {
  for (const m of Object.values(h)) m.mockReset()
  h.listUnconfirmedByBranch.mockResolvedValue([])
  h.claimDispatch.mockResolvedValue(true)
  h.notifyStaff.mockResolvedValue({ recipients: 2, pushed: 0 })
})

describe('notifyUnconfirmedRosters', () => {
  it('menanyakan H-3 dan H-1 (tanggal WIB) dan tidak mengirim bila semua sudah menjawab', async () => {
    expect(await notifyUnconfirmedRosters(NOW)).toBe(0)
    expect(h.listUnconfirmedByBranch.mock.calls.map((c) => c[0])).toEqual([
      '2026-12-21',
      '2026-12-19',
    ])
    expect(h.notifyStaff).not.toHaveBeenCalled()
  })
  it('satu notifikasi per cabang per tanggal per penanda, isi hanya jenis dan cabang', async () => {
    h.listUnconfirmedByBranch.mockImplementation(async (d: string) =>
      d === '2026-12-21'
        ? [
            { branchId: 'b1', count: 4 },
            { branchId: 'b2', count: 1 },
          ]
        : [],
    )
    expect(await notifyUnconfirmedRosters(NOW)).toBe(2)
    expect(h.claimDispatch).toHaveBeenCalledWith('jadwal_belum', 'b1:2026-12-21:h3')
    expect(h.claimDispatch).toHaveBeenCalledWith('jadwal_belum', 'b2:2026-12-21:h3')
    expect(h.notifyStaff).toHaveBeenCalledWith({
      kind: 'belum_konfirmasi',
      branchId: 'b1',
      now: NOW,
    })
    expect(JSON.stringify(h.notifyStaff.mock.calls)).not.toContain('4')
  })
  it('cron terpanggil ulang: yang sudah diklaim dilewati', async () => {
    h.listUnconfirmedByBranch.mockResolvedValue([{ branchId: 'b1', count: 1 }])
    h.claimDispatch.mockResolvedValue(false)
    expect(await notifyUnconfirmedRosters(NOW)).toBe(0)
    expect(h.notifyStaff).not.toHaveBeenCalled()
  })
  it('tanpa penerima: klaim dilepas agar dicoba lagi besok, tidak dihitung', async () => {
    h.listUnconfirmedByBranch.mockImplementation(async (d: string) =>
      d === '2026-12-19' ? [{ branchId: 'b1', count: 1 }] : [],
    )
    h.notifyStaff.mockResolvedValue({ recipients: 0, pushed: 0 })
    expect(await notifyUnconfirmedRosters(NOW)).toBe(0)
    expect(h.releaseDispatch).toHaveBeenCalledWith('jadwal_belum', 'b1:2026-12-19:h1')
  })
})
