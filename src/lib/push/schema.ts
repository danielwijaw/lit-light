import { z } from 'zod'

export const TOPICS = ['renungan', 'pengumuman'] as const
export type Topic = (typeof TOPICS)[number]
export const TOPIC_LABELS: Record<Topic, { title: string; hint: string }> = {
  renungan: {
    title: 'Renungan pagi',
    hint: 'Satu notifikasi tiap pagi bila ada renungan hari itu.',
  },
  pengumuman: { title: 'Pengumuman penting', hint: 'Hanya saat pengurus memilih mengirimkannya.' },
}

/** Hanya push service yang dikenal (security.md §3): FCM, Mozilla, Windows, Apple. */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
  /^web\.push\.apple\.com$/,
  /\.push\.apple\.com$/,
]
export function isKnownPushEndpoint(raw: string): boolean {
  try {
    const u = new URL(raw)
    return u.protocol === 'https:' && !u.port && PUSH_HOSTS.some((re) => re.test(u.hostname))
  } catch {
    return false
  }
}

const base64url = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/)

export const subscriptionSchema = z.object({
  endpoint: z.string().max(500).refine(isKnownPushEndpoint, 'endpoint tidak dikenal'),
  keys: z.object({ p256dh: base64url.max(200), auth: base64url.max(100) }),
  topics: z.array(z.enum(TOPICS)).max(TOPICS.length),
})
export type PushSubscriptionInput = z.infer<typeof subscriptionSchema>

/** Jam tenang 21.00–05.00 WIB (spec §4.10): tidak ada push di rentang ini. */
export function isQuietHour(now: Date): boolean {
  const wibHour = (now.getUTCHours() + 7) % 24
  return wibHour >= 21 || wibHour < 5
}

export type Payload = { title: string; body: string; url: string; tag: string }

/** Langganan pengingat jadwal satu perangkat tertaut: endpoint + kunci saja, tanpa topik. */
export const deviceSubscriptionSchema = subscriptionSchema.omit({ topics: true })
