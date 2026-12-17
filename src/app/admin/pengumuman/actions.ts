'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { announcementInputSchema } from '@/lib/announcements/schema'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import {
  createAnnouncement,
  deleteAnnouncement,
  getAnnouncement,
  updateAnnouncement,
} from '@/lib/data/announcements'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'

const BACK = '/admin/pengumuman'
const PERMISSION = 'announcement.write' as const

async function guard(branchId: string | null, back: string) {
  try {
    await authorize(PERMISSION, branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${back}?galat=izin`)
    throw e
  }
}

/** Tambah (tanpa `id`) atau ubah (dengan `id`). Cakupan seluruh gereja hanya untuk Admin Gereja. Audit tanpa isi. */
export async function saveAnnouncementAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const rawId = formData.get('id')
  const editing = typeof rawId === 'string' && rawId !== ''
  const id = editing ? z.uuid().safeParse(rawId) : null
  if (id && !id.success) redirect(`${BACK}?galat=isian`)
  const back = id?.success ? `${BACK}/${id.data}` : BACK

  const parsed = announcementInputSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    const consent = parsed.error.issues.some((i) => i.path[0] === 'familyConsent')
    redirect(`${back}?galat=${consent ? 'izin_keluarga' : 'isian'}`)
  }

  const own = await managedBranchId(await getGrants(session.user.id))
  let branchId: string | null
  if (id?.success) {
    const current = await getAnnouncement(id.data)
    if (!current || (current.branchId !== null && current.branchId !== own))
      redirect(`${BACK}?galat=isian`)
    branchId = current.branchId
  } else {
    branchId = parsed.data.scope === 'church' ? null : own
    if (parsed.data.scope === 'branch' && !own) redirect(`${back}?galat=izin`)
  }
  await guard(branchId, back)

  const savedId = id?.success
    ? (await updateAnnouncement(id.data, parsed.data))
      ? id.data
      : null
    : await createAnnouncement(branchId, parsed.data)
  if (!savedId) redirect(`${BACK}?galat=isian`)
  updateTag('announcements')
  await recordAudit({
    actorUserId: session.user.id,
    action: id?.success ? 'announcement.updated' : 'announcement.created',
    targetType: 'announcement',
    targetId: savedId,
    branchId,
    details: { status: parsed.data.status, kind: parsed.data.kind },
  })
  redirect(`${BACK}?ok=${id?.success ? 'diubah' : 'dibuat'}`)
}

export async function deleteAnnouncementAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect(`${BACK}?galat=isian`)

  const own = await managedBranchId(await getGrants(session.user.id))
  const current = await getAnnouncement(id.data)
  if (!current || (current.branchId !== null && current.branchId !== own))
    redirect(`${BACK}?galat=isian`)
  await guard(current.branchId, BACK)

  await deleteAnnouncement(id.data)
  updateTag('announcements')
  await recordAudit({
    actorUserId: session.user.id,
    action: 'announcement.deleted',
    targetType: 'announcement',
    targetId: id.data,
    branchId: current.branchId,
  })
  redirect(`${BACK}?ok=dihapus`)
}
