'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { recordAudit } from '@/lib/data/audit'
import { rejectSwap, replaceAssignment } from '@/lib/data/ministry'
import { gate } from '../gate'

const BACK = '/admin/penatalayanan/rekap'
const MSG = { not_found: 'isian', not_in_pool: 'bukan_tim', already: 'sudah' } as const
const replaceInput = z.object({ assignmentId: z.uuid(), memberId: z.uuid() })

/** Ganti petugas (dari permintaan tukar, penolakan, atau inisiatif pengurus). Pengganti harus anggota tim. */
export async function replaceAction(formData: FormData) {
  const { userId, branchId } = await gate(BACK)
  const parsed = replaceInput.safeParse({
    assignmentId: formData.get('assignmentId'),
    memberId: formData.get('memberId'),
  })
  if (!parsed.success) redirect(`${BACK}?galat=isian`)
  const r = await replaceAssignment(branchId, parsed.data.assignmentId, parsed.data.memberId)
  if (r !== 'ok') redirect(`${BACK}?galat=${MSG[r]}`)
  await recordAudit({
    actorUserId: userId,
    action: 'ministry.replaced',
    targetType: 'ministry_assignment',
    targetId: parsed.data.assignmentId,
    branchId,
  })
  redirect(`${BACK}?ok=diganti`)
}

export async function rejectSwapAction(formData: FormData) {
  const { userId, branchId } = await gate(BACK)
  const id = z.uuid().safeParse(formData.get('swapId'))
  if (!id.success) redirect(`${BACK}?galat=isian`)
  if (!(await rejectSwap(branchId, id.data))) redirect(`${BACK}?galat=isian`)
  await recordAudit({
    actorUserId: userId,
    action: 'ministry.swap_rejected',
    targetType: 'ministry_swap',
    targetId: id.data,
    branchId,
  })
  redirect(`${BACK}?ok=ditolak`)
}
