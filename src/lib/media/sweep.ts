import { recordAudit } from '@/lib/data/audit'
import { claimJobRun } from '@/lib/data/job-runs'
import {
  deleteMediaRow,
  listExpiredMedia,
  markOrphanMedia,
  restoreReferencedMedia,
} from '@/lib/data/media'
import { notifyStaff } from '@/lib/notifications/notify'
import { getStorage } from '@/lib/storage'

const DAY = 24 * 60 * 60 * 1000
// Tiap 3 hari; berkas baru <3 hari tak disentuh; berkas yang ditandai diberi tenggang 3 hari (D-75).
export const SWEEP_EVERY_MS = 3 * DAY - 60 * 60 * 1000 // selisih 1 jam: cron harian bergeser sedikit
export const MIN_AGE_MS = 3 * DAY
export const GRACE_MS = 3 * DAY

export type SweepResult = { ran: boolean; restored: number; marked: number; deleted: number }

/**
 * Kebersihan media (D-75): pulihkan yang dipakai lagi → hapus yang tenggangnya habis → tandai yang baru yatim →
 * beri tahu Admin Gereja (daftar + unduh cadangan). Dipanggil cron harian, tapi hanya jalan tiap 3 hari.
 * Gagal menghapus dari penyimpanan: baris dibiarkan agar dicoba lagi di putaran berikutnya.
 */
export async function runMediaSweep(now = new Date()): Promise<SweepResult> {
  if (!(await claimJobRun('media_sweep', now, SWEEP_EVERY_MS)))
    return { ran: false, restored: 0, marked: 0, deleted: 0 }
  const restored = await restoreReferencedMedia()
  let deleted = 0
  const storage = getStorage()
  for (const m of await listExpiredMedia(now, GRACE_MS)) {
    try {
      await storage.remove(m.key)
    } catch {
      continue
    }
    await deleteMediaRow(m.id)
    deleted++
  }
  const marked = await markOrphanMedia(now, MIN_AGE_MS)
  if (marked > 0) await notifyStaff({ kind: 'gambar_akan_dihapus', branchId: null, now })
  if (restored + marked + deleted > 0)
    await recordAudit({
      actorUserId: null,
      action: 'media.swept',
      details: { restored, marked, deleted },
    })
  return { ran: true, restored, marked, deleted }
}
