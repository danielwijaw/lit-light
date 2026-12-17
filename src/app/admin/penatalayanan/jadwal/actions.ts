'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { recordAudit } from '@/lib/data/audit'
import { assign, unassign } from '@/lib/data/ministry'
import { ymd } from '@/lib/ministry/schema'
import { gate } from '../gate'

const BACK = '/admin/penatalayanan/jadwal'
const assignInput = z.object({ roleId: z.uuid(), memberId: z.uuid(), date: ymd })
const MSG = {
  not_found: 'isian',
  not_in_pool: 'bukan_tim',
  already: 'sudah',
  full: 'penuh',
} as const

const back = (date: unknown) => {
  const d = ymd.safeParse(date)
  return d.success ? `${BACK}?tanggal=${d.data}` : BACK
}
const withQuery = (url: string, q: string) => `${url}${url.includes('?') ? '&' : '?'}${q}`

/** Tugaskan anggota tim ke peran pada tanggal itu (menolak bila bukan anggota tim, sudah ditugaskan, atau penuh). */
export async function assignAction(formData: FormData) {
  const { userId, branchId } = await gate(BACK)
  const to = back(formData.get('date'))
  const parsed = assignInput.safeParse({
    roleId: formData.get('roleId'),
    memberId: formData.get('memberId'),
    date: formData.get('date'),
  })
  if (!parsed.success) redirect(withQuery(to, 'galat=isian'))
  const r = await assign(branchId, parsed.data.roleId, parsed.data.memberId, parsed.data.date)
  if (r !== 'ok') redirect(withQuery(to, `galat=${MSG[r]}`))
  await recordAudit({
    actorUserId: userId,
    action: 'ministry.assigned',
    targetType: 'ministry_role',
    targetId: parsed.data.roleId,
    branchId,
    details: { date: parsed.data.date },
  })
  redirect(to)
}

export async function unassignAction(formData: FormData) {
  const { userId, branchId } = await gate(BACK)
  const to = back(formData.get('date'))
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect(withQuery(to, 'galat=isian'))
  if (!(await unassign(branchId, id.data))) redirect(withQuery(to, 'galat=isian'))
  await recordAudit({
    actorUserId: userId,
    action: 'ministry.unassigned',
    targetType: 'ministry_assignment',
    targetId: id.data,
    branchId,
  })
  redirect(to)
}
