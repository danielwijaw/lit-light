'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import {
  createDevotional,
  deleteDevotional,
  getDevotional,
  updateDevotional,
} from '@/lib/data/devotionals'
import { getGrants } from '@/lib/data/grants'
import { devotionalInputSchema } from '@/lib/devotionals/schema'

const BACK = '/admin/renungan'
const PERMISSION = 'announcement.write' as const

async function guard(branchId: string | null, back: string) {
  try {
    await authorize(PERMISSION, branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${back}?galat=izin`)
    throw e
  }
}

/** Tambah (tanpa `id`) atau ubah (dengan `id`) renungan. Cakupan seluruh gereja hanya untuk Admin Gereja. */
export async function saveDevotionalAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const rawId = formData.get('id')
  const editing = typeof rawId === 'string' && rawId !== ''
  const id = editing ? z.uuid().safeParse(rawId) : null
  if (id && !id.success) redirect(`${BACK}?galat=isian`)
  const back = id?.success ? `${BACK}/${id.data}` : BACK

  const parsed = devotionalInputSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) redirect(`${back}?galat=isian`)

  const own = await managedBranchId(await getGrants(session.user.id))
  let branchId: string | null
  if (id?.success) {
    const current = await getDevotional(id.data)
    if (!current || (current.branchId !== null && current.branchId !== own))
      redirect(`${BACK}?galat=isian`)
    branchId = current.branchId
  } else {
    branchId = parsed.data.scope === 'church' ? null : own
    if (parsed.data.scope === 'branch' && !own) redirect(`${back}?galat=izin`)
  }
  await guard(branchId, back)

  const savedId = id?.success
    ? (await updateDevotional(id.data, parsed.data))
      ? id.data
      : null
    : await createDevotional(branchId, parsed.data)
  if (!savedId) redirect(`${BACK}?galat=isian`)
  updateTag('devotionals')
  await recordAudit({
    actorUserId: session.user.id,
    action: id?.success ? 'devotional.updated' : 'devotional.created',
    targetType: 'devotional',
    targetId: savedId,
    branchId,
    details: { status: parsed.data.status },
  })
  redirect(`${BACK}?ok=${id?.success ? 'diubah' : 'dibuat'}`)
}

export async function deleteDevotionalAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect(`${BACK}?galat=isian`)

  const own = await managedBranchId(await getGrants(session.user.id))
  const current = await getDevotional(id.data)
  if (!current || (current.branchId !== null && current.branchId !== own))
    redirect(`${BACK}?galat=isian`)
  await guard(current.branchId, BACK)

  await deleteDevotional(id.data)
  updateTag('devotionals')
  await recordAudit({
    actorUserId: session.user.id,
    action: 'devotional.deleted',
    targetType: 'devotional',
    targetId: id.data,
    branchId: current.branchId,
  })
  redirect(`${BACK}?ok=dihapus`)
}
