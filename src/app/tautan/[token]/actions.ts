'use server'

import { redirect } from 'next/navigation'
import { redeemLink } from '@/lib/data/devices'
import { setDeviceCookie } from '@/lib/devices/cookie'
import { isTokenShape } from '@/lib/devices/token'

/** Dipanggil lewat tombol (POST), bukan saat tautan dibuka, agar pratinjau WhatsApp tidak menghabiskan tautan. */
export async function connectDeviceAction(formData: FormData) {
  const token = formData.get('token')
  if (!isTokenShape(token)) redirect('/saya?galat=tautan')
  const deviceToken = await redeemLink(token)
  if (!deviceToken) redirect('/saya?galat=tautan')
  await setDeviceCookie(deviceToken)
  redirect('/saya?ok=tersambung')
}
