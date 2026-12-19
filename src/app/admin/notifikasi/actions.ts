'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getSession } from '@/lib/auth/session'
import {
  markAllRead,
  markRead,
  removeStaffSubscription,
  upsertStaffSubscription,
} from '@/lib/data/staff-notifications'
import { deviceSubscriptionSchema } from '@/lib/push/schema'

const BASE = '/admin/notifikasi'

// Semua aksi di sini hanya menyentuh milik akun yang sedang masuk (authn; tak ada izin khusus), jadi
// id milik orang lain tidak berpengaruh apa pun.
export async function markReadAction(formData: FormData) {
  const session = await getSession()
  if (!session) return
  const id = z.uuid().safeParse(formData.get('id'))
  if (id.success) await markRead(session.user.id, id.data)
  revalidatePath(BASE)
}

export async function markAllReadAction() {
  const session = await getSession()
  if (!session) return
  await markAllRead(session.user.id)
  revalidatePath(BASE)
}

export type StaffPushResult = { ok: true } | { ok: false; error: 'isian' | 'masuk' }

/** Daftarkan perangkat ini untuk push pengurus (terikat akun). Endpoint & kunci tidak pernah di-log. */
export async function saveStaffSubscriptionAction(input: unknown): Promise<StaffPushResult> {
  const session = await getSession()
  if (!session) return { ok: false, error: 'masuk' }
  const parsed = deviceSubscriptionSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'isian' }
  await upsertStaffSubscription(session.user.id, {
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
  })
  return { ok: true }
}

export async function removeStaffSubscriptionAction(endpoint: unknown): Promise<StaffPushResult> {
  const session = await getSession()
  if (!session) return { ok: false, error: 'masuk' }
  if (typeof endpoint !== 'string' || endpoint.length > 500) return { ok: false, error: 'isian' }
  await removeStaffSubscription(session.user.id, endpoint)
  return { ok: true }
}
