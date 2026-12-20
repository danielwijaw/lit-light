'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { eventInputSchema } from '@/lib/calendar/events'
import { recordAudit } from '@/lib/data/audit'
import { createEvent, deleteEvent, getEventBranch } from '@/lib/data/events'
import { getGrants } from '@/lib/data/grants'
import type { Permission } from '@/lib/auth/permissions'

const BACK = '/admin/kalender'

async function guard(permission: Permission, branchId: string | null) {
  try {
    await authorize(permission, branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BACK}?galat=izin`)
    throw e
  }
}

/** Tambah acara. `scope=church` (seluruh gereja) hanya untuk Admin Gereja — dijaga `can()` dengan branchId null. */
export async function createEventAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const parsed = eventInputSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) redirect(`${BACK}/baru?galat=isian`)

  const own = await managedBranchId(await getGrants(session.user.id))
  const branchId = parsed.data.scope === 'church' ? null : own
  if (parsed.data.scope === 'branch' && !own) redirect(`${BACK}?galat=izin`)
  await guard('schedule.manage', branchId)

  const id = await createEvent(branchId, parsed.data)
  updateTag('calendar')
  await recordAudit({
    actorUserId: session.user.id,
    action: 'event.created',
    targetType: 'event',
    targetId: id,
    branchId,
  })
  redirect(`${BACK}?ok=dibuat`)
}

export async function deleteEventAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const parsed = z.object({ id: z.uuid() }).safeParse({ id: formData.get('id') })
  if (!parsed.success) redirect(`${BACK}?galat=isian`)

  const branchId = await getEventBranch(parsed.data.id)
  if (branchId === undefined) redirect(`${BACK}?galat=isian`)
  await guard('schedule.manage', branchId)

  await deleteEvent(parsed.data.id)
  updateTag('calendar')
  await recordAudit({
    actorUserId: session.user.id,
    action: 'event.deleted',
    targetType: 'event',
    targetId: parsed.data.id,
    branchId,
  })
  redirect(`${BACK}?ok=dihapus`)
}
