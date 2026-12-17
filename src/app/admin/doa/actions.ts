'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import { deletePrayer, setBulletinText, setPrayerStatus } from '@/lib/data/prayer'
import { bulletinTextSchema, PRAYER_STATUSES } from '@/lib/prayer/schema'

const BACK = '/admin/doa'
const statusInput = z.object({ id: z.uuid(), status: z.enum(PRAYER_STATUSES) })
const deleteInput = z.object({ id: z.uuid() })

/** authn → authz (prayer.read) → cabang kerja; mengembalikan sesi + cabang, atau mengalihkan. */
async function gate() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const branchId = await managedBranchId(await getGrants(session.user.id))
  if (!branchId) redirect(`${BACK}?galat=izin`)
  try {
    await authorize('prayer.read', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BACK}?galat=izin`)
    throw e
  }
  return { userId: session.user.id, branchId }
}

/** Ubah status permohonan doa. Audit hanya id + status, tanpa isi. */
export async function setPrayerStatusAction(formData: FormData) {
  const { userId, branchId } = await gate()
  const parsed = statusInput.safeParse({ id: formData.get('id'), status: formData.get('status') })
  if (!parsed.success) redirect(`${BACK}?galat=isian`)
  if (!(await setPrayerStatus(branchId, parsed.data.id, parsed.data.status)))
    redirect(`${BACK}?galat=isian`)
  await recordAudit({
    actorUserId: userId,
    action: 'prayer.status_changed',
    targetType: 'prayer_request',
    targetId: parsed.data.id,
    branchId,
    details: { status: parsed.data.status },
  })
  redirect(BACK)
}

/** Hapus permohonan sekarang. */
export async function deletePrayerAction(formData: FormData) {
  const { userId, branchId } = await gate()
  const parsed = deleteInput.safeParse({ id: formData.get('id') })
  if (!parsed.success) redirect(`${BACK}?galat=isian`)
  if (!(await deletePrayer(branchId, parsed.data.id))) redirect(`${BACK}?galat=isian`)
  await recordAudit({
    actorUserId: userId,
    action: 'prayer.deleted',
    targetType: 'prayer_request',
    targetId: parsed.data.id,
    branchId,
    details: {},
  })
  redirect(BACK)
}

/** Tulis/hapus pokok doa warta (tanpa detail pribadi). Audit hanya id + apakah terisi, tanpa isi. */
export async function setBulletinTextAction(formData: FormData) {
  const { userId, branchId } = await gate()
  const id = z.uuid().safeParse(formData.get('id'))
  const text = bulletinTextSchema.safeParse(String(formData.get('text') ?? ''))
  if (!id.success || !text.success) redirect(`${BACK}?galat=teks`)
  if (!(await setBulletinText(branchId, id.data, text.data))) redirect(`${BACK}?galat=isian`)
  await recordAudit({
    actorUserId: userId,
    action: 'prayer.bulletin_text_set',
    targetType: 'prayer_request',
    targetId: id.data,
    branchId,
    details: { filled: text.data !== null },
  })
  redirect(BACK)
}
