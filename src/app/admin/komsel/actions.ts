'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import { createKomsel, deleteKomsel, getKomsel, updateKomsel } from '@/lib/data/komsel'
import { komselFromForm } from '@/lib/komsel/schema'

const BASE = '/admin/komsel'

/** Cabang yang dikelola pengurus, dengan izin `komsel.manage`; selain itu redirect. */
async function guardedBranch(userId: string): Promise<string> {
  const branchId = await managedBranchId(await getGrants(userId))
  if (!branchId) redirect(`${BASE}?galat=izin`)
  try {
    await authorize('komsel.manage', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BASE}?galat=izin`)
    throw e
  }
  return branchId
}

/** Tambah (tanpa `id`) atau ubah (dengan `id`, hanya komsel cabang sendiri). Audit tanpa nama/wilayah. */
export async function saveKomselAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const branchId = await guardedBranch(session.user.id)
  const rawId = formData.get('id')
  const editing = typeof rawId === 'string' && rawId !== ''
  const id = editing ? z.uuid().safeParse(rawId) : null
  if (id && !id.success) redirect(`${BASE}?galat=isian`)
  const back = id?.success ? `${BASE}/${id.data}` : `${BASE}/baru`
  const parsed = komselFromForm(formData)
  if (!parsed.success) redirect(`${back}?galat=isian`)

  let savedId: string
  if (id?.success) {
    const current = await getKomsel(id.data)
    if (!current || current.branchId !== branchId) redirect(`${BASE}?galat=isian`)
    if (!(await updateKomsel(id.data, parsed.data))) redirect(`${BASE}?galat=isian`)
    savedId = id.data
  } else {
    savedId = await createKomsel(branchId, parsed.data)
  }
  updateTag('komsel')
  await recordAudit({
    actorUserId: session.user.id,
    action: id?.success ? 'komsel.updated' : 'komsel.created',
    targetType: 'komsel',
    targetId: savedId,
    branchId,
    details: { status: parsed.data.status },
  })
  redirect(`${BASE}?ok=${id?.success ? 'diubah' : 'dibuat'}`)
}

export async function deleteKomselAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const branchId = await guardedBranch(session.user.id)
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect(`${BASE}?galat=isian`)
  const current = await getKomsel(id.data)
  if (!current || current.branchId !== branchId) redirect(`${BASE}?galat=isian`)
  await deleteKomsel(id.data)
  updateTag('komsel')
  await recordAudit({
    actorUserId: session.user.id,
    action: 'komsel.deleted',
    targetType: 'komsel',
    targetId: id.data,
    branchId,
  })
  redirect(`${BASE}?ok=dihapus`)
}
