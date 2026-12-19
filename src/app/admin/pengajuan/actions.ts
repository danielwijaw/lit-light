'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import { addChildFromRequest } from '@/lib/data/service-child'
import { getMember } from '@/lib/data/members'
import {
  applyCompletion,
  linkRequestMember,
  saveRequestNotes,
  setRequestStatus,
} from '@/lib/data/services'
import { statusInputSchema } from '@/lib/services/schema'

const BACK = '/admin/pengajuan'

async function gate() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const branchId = await managedBranchId(await getGrants(session.user.id))
  if (!branchId) redirect(`${BACK}?galat=izin`)
  try {
    await authorize('service_request.manage', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BACK}?galat=izin`)
    throw e
  }
  return { userId: session.user.id, branchId }
}

/** Ubah status mengikuti alur. Audit hanya id + status, tanpa data pemohon. */
export async function setRequestStatusAction(formData: FormData) {
  const { userId, branchId } = await gate()
  const id = z.uuid().safeParse(formData.get('id'))
  const parsed = statusInputSchema.safeParse({
    status: formData.get('status'),
    scheduledOn: formData.get('scheduledOn') ?? '',
  })
  if (!id.success || !parsed.success) redirect(`${BACK}?galat=isian`)
  const r = await setRequestStatus(branchId, id.data, parsed.data.status, parsed.data.scheduledOn)
  if (r === 'need_date') redirect(`${BACK}?galat=tanggal`)
  if (r !== 'ok') redirect(`${BACK}?galat=isian`)
  await recordAudit({
    actorUserId: userId,
    action: 'service.request_status_changed',
    targetType: 'service_request',
    targetId: id.data,
    branchId,
    details: { status: parsed.data.status },
  })
  if (parsed.data.status === 'selesai') {
    const applied = await applyCompletion(branchId, id.data)
    if (applied !== 'none') {
      await recordAudit({
        actorUserId: userId,
        action: 'service.request_applied',
        targetType: 'service_request',
        targetId: id.data,
        branchId,
        details: { result: applied },
      })
    }
    redirect(
      `${BACK}?ok=${applied === 'filled' ? 'jemaat' : applied === 'already' ? 'sudahada' : 'selesai'}`,
    )
  }
  redirect(BACK)
}

/** Tautkan pengajuan ke jemaat cabang ini (atau lepas). Audit hanya id. */
export async function linkRequestMemberAction(formData: FormData) {
  const { userId, branchId } = await gate()
  const id = z.uuid().safeParse(formData.get('id'))
  const raw = formData.get('memberId')
  const member = raw === '' || raw === null ? null : z.uuid().safeParse(raw)
  if (!id.success || (member && !member.success)) redirect(`${BACK}?galat=isian`)
  const memberId = member?.success ? member.data : null
  if (memberId && !(await getMember(branchId, memberId))) redirect(`${BACK}?galat=isian`)
  if (!(await linkRequestMember(branchId, id.data, memberId))) redirect(`${BACK}?galat=isian`)
  await recordAudit({
    actorUserId: userId,
    action: 'service.request_linked',
    targetType: 'service_request',
    targetId: id.data,
    branchId,
    details: { linked: memberId !== null },
  })
  redirect(BACK)
}

const notesInput = z.object({
  id: z.uuid(),
  note: z.string().trim().max(1000),
  checked: z.array(z.coerce.number().int().min(0).max(11)).max(12),
})

/** Catatan internal + centang syarat (dokumen fisik hanya dicentang, tidak diunggah). */
export async function saveRequestNotesAction(formData: FormData) {
  const { userId, branchId } = await gate()
  const parsed = notesInput.safeParse({
    id: formData.get('id'),
    note: formData.get('note') ?? '',
    checked: formData.getAll('checked'),
  })
  if (!parsed.success) redirect(`${BACK}?galat=isian`)
  if (!(await saveRequestNotes(branchId, parsed.data.id, parsed.data.note, parsed.data.checked)))
    redirect(`${BACK}?galat=isian`)
  await recordAudit({
    actorUserId: userId,
    action: 'service.request_noted',
    targetType: 'service_request',
    targetId: parsed.data.id,
    branchId,
    details: { checked: parsed.data.checked.length },
  })
  redirect(BACK)
}

/**
 * Tambahkan anak dari pengajuan Selesai ke family tree (D-73) setelah pengurus melihat pratinjau. Idempoten.
 * Audit hanya id pengajuan + hasil; nama dan tanggal lahir anak tidak dicatat.
 */
export async function addChildAction(formData: FormData) {
  const { userId, branchId } = await gate()
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect(`${BACK}?galat=isian`)
  const r = await addChildFromRequest(branchId, id.data)
  if (r === 'not_ready' || r === 'failed') redirect(`${BACK}?galat=anak`)
  if (r === 'ok')
    await recordAudit({
      actorUserId: userId,
      action: 'service.child_added',
      targetType: 'service_request',
      targetId: id.data,
      branchId,
    })
  redirect(`${BACK}?ok=${r === 'ok' ? 'anak' : 'anakada'}`)
}
