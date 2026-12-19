import { recordAudit } from '@/lib/data/audit'
import { listPublishedDevotionals } from '@/lib/data/devotionals'
import { purgeExpiredGuests } from '@/lib/data/guests'
import { purgeExpiredPrayer } from '@/lib/data/prayer'
import { purgeExpiredRequests } from '@/lib/data/services'
import { purgeOldNotifications } from '@/lib/data/staff-notifications'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { notifyUnconfirmedRosters } from '@/lib/notifications/unconfirmed'
import { sendRosterReminders } from '@/lib/push/reminders'
import { notifyTopic } from '@/lib/push/send'
import { jakartaDate } from '@/lib/weeks/content'

export type DailyResult = {
  guestsPurged: number
  prayerPurged: number
  requestsPurged: number
  notificationsPurged: number
  devotionalPush: string
  rosterReminders: number
  unconfirmedNotices: number
}

/**
 * Pekerjaan harian, dipanggil cron sekitar 05.00 WIB: hapus data yang lewat masa simpan, lalu kirim renungan pagi.
 * Hasil hanya angka/status (tanpa data pribadi). Aman dipanggil ulang: push renungan hanya sekali per renungan.
 */
export async function runDaily(now = new Date()): Promise<DailyResult> {
  const [guestsPurged, prayerPurged, requestsPurged] = [
    await purgeExpiredGuests(now),
    await purgeExpiredPrayer(now),
    await purgeExpiredRequests(now),
  ]
  // Jejak penghapusan otomatis (hanya jumlah, tanpa data pribadi); tanpa pelaku karena dijalankan sistem.
  if (guestsPurged + prayerPurged + requestsPurged > 0)
    await recordAudit({
      actorUserId: null,
      action: 'retention.purged',
      details: { guests: guestsPurged, prayer: prayerPurged, requests: requestsPurged },
    })
  let devotionalPush = 'none'
  const branchId = await getPrimaryBranchId()
  if (branchId) {
    const today = jakartaDate(now)
    const todays = (await listPublishedDevotionals(branchId, today, 5)).find(
      (d) => d.publishOn === today,
    )
    if (todays) {
      const r = await notifyTopic({
        branchId,
        topic: 'renungan',
        ref: todays.id,
        now,
        payload: {
          title: 'Renungan hari ini',
          body: todays.verseRef ? `${todays.title} · ${todays.verseRef}` : todays.title,
          url: `/renungan/${todays.id}`,
          tag: 'renungan',
        },
      })
      devotionalPush = r.status
    }
  }
  const rosterReminders = await sendRosterReminders(now)
  const unconfirmedNotices = await notifyUnconfirmedRosters(now)
  // Notifikasi pengurus lewat 90 hari dibuang (isinya generik; ini hanya merapikan daftar).
  const notificationsPurged = await purgeOldNotifications(now)
  return {
    guestsPurged,
    prayerPurged,
    requestsPurged,
    notificationsPurged,
    devotionalPush,
    rosterReminders,
    unconfirmedNotices,
  }
}
