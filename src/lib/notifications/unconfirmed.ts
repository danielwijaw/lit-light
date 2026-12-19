import { listUnconfirmedByBranch } from '@/lib/data/ministry'
import { claimDispatch, releaseDispatch } from '@/lib/data/push'
import { shiftDays } from '@/lib/ministry/schema'
import { jakartaDate } from '@/lib/weeks/content'
import { notifyStaff } from './notify'

// Sama dengan pengingat ke pelayan (H-3 dan H-1): koordinator diberi tahu bila masih ada yang belum menjawab.
const OFFSETS = [
  { days: 3, tag: 'h3' },
  { days: 1, tag: 'h1' },
] as const

/**
 * Notifikasi "belum konfirmasi" ke pengurus penjadwalan tiap cabang. Satu per cabang per tanggal ibadah per penanda,
 * sehingga aman bila cron terpanggil ulang. Isi generik (tanpa nama pelayan atau jumlah). Mengembalikan jumlah
 * notifikasi yang dibuat.
 */
export async function notifyUnconfirmedRosters(now = new Date()): Promise<number> {
  const today = jakartaDate(now)
  let total = 0
  for (const o of OFFSETS) {
    const date = shiftDays(today, o.days)
    for (const { branchId } of await listUnconfirmedByBranch(date)) {
      const ref = `${branchId}:${date}:${o.tag}`
      if (!(await claimDispatch('jadwal_belum', ref))) continue
      const r = await notifyStaff({ kind: 'belum_konfirmasi', branchId, now })
      // Tak ada penerima (belum ada koordinator): lepas klaim agar bisa dicoba lagi bila nanti ada.
      if (r.recipients === 0) await releaseDispatch('jadwal_belum', ref)
      else total++
    }
  }
  return total
}
