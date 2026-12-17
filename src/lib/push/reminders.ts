import { listMemberPush, removeDevicePushByEndpoint } from '@/lib/data/devices'
import { listReminderTargets } from '@/lib/data/ministry'
import { claimDispatch, releaseDispatch } from '@/lib/data/push'
import { shiftDays } from '@/lib/ministry/schema'
import { jakartaDate } from '@/lib/weeks/content'
import { deliver, pushConfig } from './send'
import { isQuietHour } from './schema'

const OFFSETS = [
  { days: 3, tag: 'h3', label: '3 hari lagi' },
  { days: 1, tag: 'h1', label: 'Besok' },
] as const

/**
 * Pengingat jadwal pelayanan H-3 dan H-1 ke HP jemaat yang tersambung dan mengaktifkan pengingat. Hanya untuk
 * penugasan yang belum menolak/ditukar. Satu pengingat per penugasan per penanda (aman bila cron terpanggil ulang).
 * Isi hanya nama peran dan waktu, tanpa nama orang. Mengembalikan jumlah notifikasi terkirim.
 */
export async function sendRosterReminders(now = new Date()): Promise<number> {
  const cfg = pushConfig()
  if (!cfg || isQuietHour(now)) return 0
  const today = jakartaDate(now)
  let total = 0
  for (const o of OFFSETS) {
    for (const t of await listReminderTargets(shiftDays(today, o.days))) {
      const ref = `${t.id}:${o.tag}`
      if (!(await claimDispatch('jadwal', ref))) continue
      const subs = await listMemberPush(t.memberId)
      if (subs.length === 0) {
        // Belum ada perangkat dengan pengingat: lepas klaim agar HP yang mengaktifkan nanti tetap diingatkan.
        await releaseDispatch('jadwal', ref)
        continue
      }
      const r = await deliver(
        cfg,
        subs,
        {
          title: 'Pengingat pelayanan',
          body: `${o.label} Anda bertugas sebagai ${t.roleName}. Buka untuk menjawab.`,
          url: '/saya',
          tag: `jadwal-${t.id}`,
        },
        removeDevicePushByEndpoint,
      )
      if (r.sent === 0 && r.failed > 0) await releaseDispatch('jadwal', ref)
      total += r.sent
    }
  }
  return total
}
