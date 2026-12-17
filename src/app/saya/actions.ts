'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { addBlockout, removeBlockout, revokeSelf } from '@/lib/data/devices'
import { respondAssignment } from '@/lib/data/ministry'
import { clearDeviceCookie, currentDevice } from '@/lib/devices/cookie'
import { shiftDays, ymd } from '@/lib/ministry/schema'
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
