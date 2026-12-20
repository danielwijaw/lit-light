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
import {
  type DevotionalImage,
  devotionalInputSchema,
  IMAGE_ALT_MAX,
} from '@/lib/devotionals/schema'
import { pickedFile, uploadImage } from '@/lib/media/upload'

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
  const back = id?.success ? `${BACK}/${id.data}` : `${BACK}/baru`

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

  // Foto (12b): berkas baru menggantikan; "buang" melepas; ubah deskripsi saja mempertahankan berkas lama.
  const file = pickedFile(formData.get('photoFile'))
  const alt = String(formData.get('photoAlt') ?? '')
    .trim()
    .slice(0, IMAGE_ALT_MAX)
  if (file && !alt) redirect(`${back}?galat=fotoalt`) // sebelum menyimpan apa pun
  const current = id?.success ? await getDevotional(id.data) : null
  let image: DevotionalImage | null | undefined =
    formData.get('photoRemove') === 'on'
      ? null
      : current?.image && alt && alt !== current.image.alt
        ? { ...current.image, alt }
        : undefined
  let uploadError: string | null = null
  if (file) {
    const r = await uploadImage(file, 'photo', session.user.id)
    if (r.ok) image = { mediaId: r.id, width: r.width, height: r.height, alt }
    else uploadError = r.error
  }

  const savedId = id?.success
    ? (await updateDevotional(id.data, parsed.data, image))
      ? id.data
      : null
    : await createDevotional(branchId, parsed.data, image ?? null)
  if (!savedId) redirect(`${BACK}?galat=isian`)
  updateTag('devotionals')
  await recordAudit({
    actorUserId: session.user.id,
    action: id?.success ? 'devotional.updated' : 'devotional.created',
    targetType: 'devotional',
    targetId: savedId,
    branchId,
    details: {
      status: parsed.data.status,
      photo: image === undefined ? 'same' : image ? 'set' : 'removed',
    },
  })
  const ok = id?.success ? 'diubah' : 'dibuat'
  redirect(uploadError ? `${back}?galat=foto-${uploadError}` : `${BACK}?ok=${ok}`)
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
