import { sendNotification } from 'web-push'
import {
  claimDispatch,
  listSubscriptions,
  releaseDispatch,
  removeSubscription,
} from '@/lib/data/push'
import { getEnv } from '@/lib/env'
import { isQuietHour, type Payload, type Topic } from './schema'

/** Push aktif hanya bila kunci VAPID lengkap dan kontaknya https/mailto (syarat push service). */
export function pushConfig(): { publicKey: string; privateKey: string; subject: string } | null {
  const e = getEnv()
  const subject = e.VAPID_SUBJECT ?? e.NEXT_PUBLIC_APP_URL
  if (!e.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !e.VAPID_PRIVATE_KEY) return null
  if (!/^(mailto:|https:\/\/)/.test(subject)) return null
  return { publicKey: e.NEXT_PUBLIC_VAPID_PUBLIC_KEY, privateKey: e.VAPID_PRIVATE_KEY, subject }
}

export type NotifyResult =
  | { status: 'disabled' | 'quiet' | 'duplicate' | 'empty' }
  | { status: 'sent'; sent: number; removed: number; failed: number }

/**
 * Kirim satu notifikasi topik ke semua pelanggan cabang. Aturan: jam tenang 21.00–05.00 WIB tidak mengirim,
 * satu `ref` hanya sekali, langganan mati (404/410) dibuang. Isi notifikasi tidak pernah di-log.
 */
export async function notifyTopic(args: {
  branchId: string
  topic: Topic
  ref: string
  payload: Payload
  now?: Date
}): Promise<NotifyResult> {
  const { branchId, topic, ref, payload, now = new Date() } = args
  const cfg = pushConfig()
  if (!cfg) return { status: 'disabled' }
  if (isQuietHour(now)) return { status: 'quiet' }
  if (!(await claimDispatch(topic, ref))) return { status: 'duplicate' }

  const targets = await listSubscriptions(branchId, topic)
  if (targets.length === 0) return { status: 'empty' }

  const r = await deliver(cfg, targets, payload, removeSubscription)
  // Semua gagal (bukan karena langganan mati) → lepas klaim supaya bisa dicoba lagi.
  if (r.sent === 0 && r.failed > 0) await releaseDispatch(topic, ref)
  return { status: 'sent', ...r }
}

/** Kirim satu payload ke daftar langganan; langganan mati (404/410) dibuang lewat `drop`. */
export async function deliver(
  cfg: { publicKey: string; privateKey: string; subject: string },
  targets: { endpoint: string; p256dh: string; auth: string }[],
  payload: Payload,
  drop: (endpoint: string) => Promise<unknown>,
): Promise<{ sent: number; removed: number; failed: number }> {
  const body = JSON.stringify(payload)
  const options = {
    vapidDetails: { subject: cfg.subject, publicKey: cfg.publicKey, privateKey: cfg.privateKey },
    TTL: 6 * 3600,
    urgency: 'low' as const,
  }
  let sent = 0
  let removed = 0
  let failed = 0
  for (const t of targets) {
    try {
      await sendNotification(
        { endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } },
        body,
        options,
      )
      sent++
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      if (code === 404 || code === 410) {
        await drop(t.endpoint)
        removed++
      } else failed++
    }
  }
  return { sent, removed, failed }
}
