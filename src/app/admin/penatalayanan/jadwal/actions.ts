'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { recordAudit } from '@/lib/data/audit'
import { blockedInRange } from '@/lib/data/devices'
import {
  assign,
  lastServedBefore,
  listAssignmentsRange,
  listPool,
  listRoles,
  unassign,
} from '@/lib/data/ministry'
import { generateRoster } from '@/lib/ministry/generate'
import { generateInputSchema, sundaysOf, ymd } from '@/lib/ministry/schema'
import { jakartaDate } from '@/lib/weeks/content'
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

/**
 * Susun otomatis satu bulan: hanya mengisi slot kosong pada Minggu yang belum lewat; jadwal yang sudah ada tidak
 * diubah. Hasilnya tetap bisa diubah manual.
 */
export async function generateAction(formData: FormData) {
  const { userId, branchId } = await gate(BACK)
  const parsed = generateInputSchema.safeParse({
    month: formData.get('month'),
    max: formData.get('max'),
  })
  if (!parsed.success) redirect(withQuery(BACK, 'galat=isian'))
  const today = jakartaDate(new Date())
  const dates = sundaysOf(parsed.data.month).filter((d) => d >= today)
  if (dates.length === 0) redirect(withQuery(BACK, 'galat=lewat'))
  const [roles, pool, existing] = await Promise.all([
    listRoles(branchId),
    listPool(branchId),
    listAssignmentsRange(branchId, dates[0], dates[dates.length - 1]),
  ])
  const members = [...new Set(Object.values(pool).flat())]
  const [blocked, lastServed] = await Promise.all([
    blockedInRange(members, dates[0], dates[dates.length - 1]),
    lastServedBefore(branchId, dates[0]),
  ])
  const result = generateRoster({
    dates,
    roles,
    pool,
    existing: existing.filter((a) => a.status !== 'swapped'),
    blocked,
    lastServed,
    maxPerMonth: parsed.data.max,
  })
  let filled = 0
  for (const p of result.picks)
    if ((await assign(branchId, p.roleId, p.memberId, p.serviceDate)) === 'ok') filled++
  const missing =
    result.unfilled.reduce((n, u) => n + u.missing, 0) + (result.picks.length - filled)
  await recordAudit({
    actorUserId: userId,
    action: 'ministry.generated',
    targetType: 'ministry_role',
    branchId,
    details: { month: parsed.data.month, filled, missing },
  })
  redirect(`${BACK}?tanggal=${dates[0]}&ok=susun&isi=${filled}&kurang=${missing}`)
}
