import { can } from '@/lib/auth/permissions'
import { listStaff } from '@/lib/data/grants'
import {
  createNotifications,
  dropStaffSubscription,
  listStaffSubscriptions,
} from '@/lib/data/staff-notifications'
import { deliver, pushConfig } from '@/lib/push/send'
import { isQuietHour } from '@/lib/push/schema'
import { NOTIFICATION_KINDS, type NotificationKind } from './kinds'

export type NotifyStaffResult = { recipients: number; pushed: number }

/**
 * Buat notifikasi internal untuk pengurus yang berhak, lalu kirim push ke perangkat mereka.
 * Penerima: `toUserId` bila diberikan; selain itu semua akun aktif yang punya izin jenis ini di `branchId`,
 * tanpa `exceptUserId` (mis. pengaju usulan). Notifikasi di daftar selalu dibuat; push mengikuti jam tenang
 * 21.00–05.00 WIB dan kunci VAPID. Tidak pernah melempar galat: kegagalan notifikasi tak boleh menggagalkan
 * aksi utamanya (pengajuan, usulan, reset).
 */
export async function notifyStaff(args: {
  kind: NotificationKind
  branchId: string | null
  toUserId?: string
  exceptUserId?: string
  now?: Date
}): Promise<NotifyStaffResult> {
  const { kind, branchId, toUserId, exceptUserId, now = new Date() } = args
  try {
    const def = NOTIFICATION_KINDS[kind]
    const staff = await listStaff()
    const recipients = staff.filter((s) => {
      if (s.disabled || s.userId === exceptUserId) return false
      if (toUserId) return s.userId === toUserId
      return def.permission !== null && can({ grants: s.grants }, def.permission, branchId)
    })
    if (recipients.length === 0) return { recipients: 0, pushed: 0 }

    await createNotifications(
      recipients.map((r) => ({
        userId: r.userId,
        branchId,
        kind,
        title: def.title,
        body: def.body,
        url: def.url,
      })),
    )

    const cfg = pushConfig()
    if (!cfg || isQuietHour(now)) return { recipients: recipients.length, pushed: 0 }
    const targets = await listStaffSubscriptions(recipients.map((r) => r.userId))
    const result = await deliver(
      cfg,
      targets,
      { title: def.title, body: def.body, url: def.url, tag: `staff-${kind}` },
      dropStaffSubscription,
    )
    return { recipients: recipients.length, pushed: result.sent }
  } catch {
    // Sengaja tidak di-log: galat bisa memuat endpoint langganan.
    return { recipients: 0, pushed: 0 }
  }
}
