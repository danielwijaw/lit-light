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
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { notifyTopic } from '@/lib/push/send'
import { jakartaDate } from '@/lib/weeks/content'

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
  const back = id?.success ? `${BACK}/${id.data}` : `${BACK}/baru`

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
  const push =
    formData.get('notify') === 'on' ? await pushAnnouncement(parsed.data, savedId, branchId) : ''
  redirect(`${BACK}?ok=${id?.success ? 'diubah' : 'dibuat'}${push}`)
}

/**
 * Notifikasi opsional: hanya pengumuman umum yang terbit dan sedang tampil (kabar duka/suka tidak pernah di-push).
 * Hasil dikembalikan sebagai potongan query untuk pesan di halaman.
 */
async function pushAnnouncement(
  a: { kind: string; status: string; title: string; startsOn: string; endsOn: string },
  id: string,
  branchId: string | null,
): Promise<string> {
  const today = jakartaDate(new Date())
  if (a.kind !== 'umum' || a.status !== 'terbit' || a.startsOn > today || a.endsOn < today)
    return '&push=belum'
  const target = branchId ?? (await getPrimaryBranchId())
  if (!target) return '&push=kosong'
  const r = await notifyTopic({
    branchId: target,
    topic: 'pengumuman',
    ref: id,
    payload: { title: 'Pengumuman', body: a.title, url: '/pengumuman', tag: 'pengumuman' },
  })
  return `&push=${r.status}`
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
