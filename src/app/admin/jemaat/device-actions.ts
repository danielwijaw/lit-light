'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { recordAudit } from '@/lib/data/audit'
import { createLink, revokeDevice } from '@/lib/data/devices'
import { getMember } from '@/lib/data/members'
import { NEW_LINK_COOKIE } from '@/lib/devices/token'
import { guard } from './guard'

const LIST = '/admin/jemaat'

/** Buat tautan sambung-HP. Tautan mentah ditampilkan sekali lewat cookie singkat (2 menit), tidak disimpan di URL/DB. */
export async function createDeviceLinkAction(formData: FormData) {
  const id = z.uuid().safeParse(formData.get('memberId'))
  if (!id.success) redirect(`${LIST}?galat=isian`)
  const back = `${LIST}/${id.data}`
  const { session, branchId } = await guard('member.write', back)
  const m = await getMember(branchId, id.data)
  if (!m || m.archive || m.anonymizedAt) redirect(`${back}?galat=isian`)
  const { token } = await createLink(branchId, id.data, session.user.id)
  ;(await cookies()).set(NEW_LINK_COOKIE, `${id.data}.${token}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: LIST,
    maxAge: 120,
  })
  await recordAudit({
    actorUserId: session.user.id,
    action: 'device.link_created',
    targetType: 'member',
    targetId: id.data,
    branchId,
  })
  redirect(`${back}?ok=tautan#perangkat`)
}

export async function revokeDeviceAction(formData: FormData) {
  const ids = z
    .object({ memberId: z.uuid(), deviceId: z.uuid() })
    .safeParse({ memberId: formData.get('memberId'), deviceId: formData.get('deviceId') })
  if (!ids.success) redirect(`${LIST}?galat=isian`)
  const back = `${LIST}/${ids.data.memberId}`
  const { session, branchId } = await guard('member.write', back)
  if (!(await revokeDevice(branchId, ids.data.memberId, ids.data.deviceId)))
    redirect(`${back}?galat=isian#perangkat`)
  await recordAudit({
    actorUserId: session.user.id,
    action: 'device.revoked',
    targetType: 'member',
    targetId: ids.data.memberId,
    branchId,
  })
  redirect(`${back}?ok=dicabut#perangkat`)
}
