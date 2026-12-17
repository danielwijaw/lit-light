import { cookies } from 'next/headers'
import { getDevice, type DeviceInfo } from '@/lib/data/devices'
import { DEVICE_COOKIE } from './token'

/** Perangkat jemaat dari cookie; `null` bila belum tersambung atau sudah dicabut. */
export async function currentDevice(): Promise<DeviceInfo | null> {
  return getDevice((await cookies()).get(DEVICE_COOKIE)?.value)
}

export async function setDeviceCookie(token: string) {
  ;(await cookies()).set(DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 180 * 86_400,
  })
}

export async function clearDeviceCookie() {
  ;(await cookies()).set(DEVICE_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 })
}
