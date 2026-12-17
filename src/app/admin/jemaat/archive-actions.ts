'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { recordAudit } from '@/lib/data/audit'
import { archiveMember, restoreMember } from '@/lib/data/members'
import { archiveInputSchema } from '@/lib/members/schema'
import { guard } from './guard'

const LIST = '/admin/jemaat'
const RESULT_ERRORS = { not_found: 'isian', already: 'arsip', not_archived: 'arsip' } as const

/** Arsipkan jemaat dari cabang (pindah/keluar/meninggal/lainnya). Audit: id + alasan, tanpa nama. */
export async function archiveMemberAction(formData: FormData) {
  const id = z.uuid().safeParse(formData.get('memberId'))
  if (!id.success) redirect(`${LIST}?galat=isian`)
  const back = `${LIST}/${id.data}`
  const { session, branchId } = await guard('member.write', back)
  const input = archiveInputSchema.safeParse({
    reason: formData.get('reason'),
    on: formData.get('on'),
  })
  if (!input.success) redirect(`${back}?galat=isian#arsip`)

  const r = await archiveMember(branchId, id.data, input.data)
  if (r !== 'ok') redirect(`${back}?galat=${RESULT_ERRORS[r]}#arsip`)
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.archived',
    targetType: 'member',
    targetId: id.data,
    branchId,
    details: { reason: input.data.reason },
  })
  redirect(`${back}?ok=diarsipkan`)
}

/** Pulihkan jemaat dari arsip ke daftar aktif. */
export async function restoreMemberAction(formData: FormData) {
  const id = z.uuid().safeParse(formData.get('memberId'))
  if (!id.success) redirect(`${LIST}?galat=isian`)
  const back = `${LIST}/${id.data}`
  const { session, branchId } = await guard('member.write', back)

  const r = await restoreMember(branchId, id.data)
  if (r !== 'ok') redirect(`${back}?galat=${RESULT_ERRORS[r]}#arsip`)
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.restored',
    targetType: 'member',
    targetId: id.data,
    branchId,
  })
  redirect(`${back}?ok=dipulihkan`)
}
