'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import { createSermon, deleteSermon, getSermon, updateSermon } from '@/lib/data/sermons'
import { sermonInputSchema } from '@/lib/sermons/schema'

const BACK = '/admin/khotbah'
const PERMISSION = 'announcement.write' as const

async function guard(branchId: string, back: string) {
  try {
    await authorize(PERMISSION, branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${back}?galat=izin`)
    throw e
  }
}

/** Tambah (tanpa `id`) atau ubah (dengan `id`) khotbah di cabang kerja. Audit tanpa isi. */
export async function saveSermonAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const rawId = formData.get('id')
  const editing = typeof rawId === 'string' && rawId !== ''
  const id = editing ? z.uuid().safeParse(rawId) : null
  if (id && !id.success) redirect(`${BACK}?galat=isian`)
  const back = id?.success ? `${BACK}/${id.data}` : `${BACK}/baru`

  const parsed = sermonInputSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) redirect(`${back}?galat=isian`)

  const own = await managedBranchId(await getGrants(session.user.id))
  let branchId: string
  if (id?.success) {
    const current = await getSermon(id.data)
    if (!current || current.branchId !== own) redirect(`${BACK}?galat=isian`)
    branchId = current.branchId
  } else {
    if (!own) redirect(`${back}?galat=izin`)
    branchId = own
  }
  await guard(branchId, back)

  const savedId = id?.success
    ? (await updateSermon(id.data, parsed.data))
      ? id.data
      : null
    : await createSermon(branchId, parsed.data)
  if (!savedId) redirect(`${BACK}?galat=isian`)
  updateTag('sermons')
  await recordAudit({
    actorUserId: session.user.id,
    action: id?.success ? 'sermon.updated' : 'sermon.created',
    targetType: 'sermon',
    targetId: savedId,
    branchId,
    details: { status: parsed.data.status },
  })
  redirect(`${BACK}?ok=${id?.success ? 'diubah' : 'dibuat'}`)
}

export async function deleteSermonAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect(`${BACK}?galat=isian`)

  const own = await managedBranchId(await getGrants(session.user.id))
  const current = await getSermon(id.data)
  if (!current || current.branchId !== own) redirect(`${BACK}?galat=isian`)
  await guard(current.branchId, BACK)

  await deleteSermon(id.data)
  updateTag('sermons')
  await recordAudit({
    actorUserId: session.user.id,
    action: 'sermon.deleted',
    targetType: 'sermon',
    targetId: id.data,
    branchId: current.branchId,
  })
  redirect(`${BACK}?ok=dihapus`)
}
