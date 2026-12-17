'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import {
  addBlockout,
  removeBlockout,
  removeDevicePush,
  revokeSelf,
  saveDevicePush,
} from '@/lib/data/devices'
import { requestSwap, respondAssignment } from '@/lib/data/ministry'
import { clearDeviceCookie, currentDevice } from '@/lib/devices/cookie'
import { shiftDays, ymd } from '@/lib/ministry/schema'
import { deviceSubscriptionSchema } from '@/lib/push/schema'
import { jakartaDate } from '@/lib/weeks/content'

const BACK = '/saya'
const respondInput = z.object({ id: z.uuid(), status: z.enum(['accepted', 'declined']) })

/** authn = perangkat dari cookie; setiap aksi hanya menyentuh data pemilik perangkat itu. */
async function device() {
  const d = await currentDevice()
  if (!d) redirect(`${BACK}?galat=perangkat`)
  return d
}

export async function respondAction(formData: FormData) {
  const d = await device()
  const parsed = respondInput.safeParse({ id: formData.get('id'), status: formData.get('status') })
  if (!parsed.success) redirect(`${BACK}?galat=isian`)
  const ok = await respondAssignment(
    d.memberId,
    parsed.data.id,
    parsed.data.status,
    jakartaDate(new Date()),
  )
  redirect(ok ? `${BACK}?ok=${parsed.data.status}` : `${BACK}?galat=jadwal`)
}

export async function addBlockoutAction(formData: FormData) {
  const d = await device()
  const date = ymd.safeParse(formData.get('date'))
  const today = jakartaDate(new Date())
  if (!date.success || date.data < today || date.data > shiftDays(today, 366))
    redirect(`${BACK}?galat=tanggal`)
  await addBlockout(d.memberId, date.data)
  redirect(`${BACK}?ok=berhalangan`)
}

export async function removeBlockoutAction(formData: FormData) {
  const d = await device()
  const date = ymd.safeParse(formData.get('date'))
  if (!date.success) redirect(`${BACK}?galat=tanggal`)
  await removeBlockout(d.memberId, date.data)
  redirect(`${BACK}?ok=dibuka`)
}

export async function disconnectAction() {
  const d = await currentDevice()
  if (d) await revokeSelf(d.id)
  await clearDeviceCookie()
  redirect(`${BACK}?ok=putus`)
}

/** Minta pengurus mencarikan pengganti. Pengganti dipilih dan disetujui pengurus, bukan oleh jemaat. */
export async function requestSwapAction(formData: FormData) {
  const d = await device()
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect(`${BACK}?galat=isian`)
  const ok = await requestSwap(d.memberId, id.data, jakartaDate(new Date()))
  redirect(ok ? `${BACK}?ok=tukar` : `${BACK}?galat=jadwal`)
}

export type DevicePushResult = { ok: true } | { ok: false; error: 'isian' | 'perangkat' }

/** Aktifkan pengingat jadwal di HP ini. Endpoint & kunci tidak pernah di-log. */
export async function saveDevicePushAction(input: unknown): Promise<DevicePushResult> {
  const d = await currentDevice()
  if (!d) return { ok: false, error: 'perangkat' }
  const parsed = deviceSubscriptionSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'isian' }
  await saveDevicePush(d.id, {
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
  })
  return { ok: true }
}

export async function removeDevicePushAction(): Promise<DevicePushResult> {
  const d = await currentDevice()
  if (!d) return { ok: false, error: 'perangkat' }
  await removeDevicePush(d.id)
  return { ok: true }
}
