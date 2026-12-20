'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { recordAudit } from '@/lib/data/audit'
import { getMember } from '@/lib/data/members'
import { addToPool, createRole, deleteRole, removeFromPool } from '@/lib/data/ministry'
import { roleInputSchema } from '@/lib/ministry/schema'
import { jakartaDate } from '@/lib/weeks/content'
import { gate } from './gate'

const BACK = '/admin/penatalayanan'
const ids = z.object({ roleId: z.uuid(), memberId: z.uuid() })

export async function createRoleAction(formData: FormData) {
  const { userId, branchId } = await gate(BACK)
  const parsed = roleInputSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) redirect(`${BACK}/baru?galat=isian`)
  if ((await createRole(branchId, parsed.data)) === 'exists') redirect(`${BACK}/baru?galat=ada`)
  await recordAudit({
    actorUserId: userId,
    action: 'ministry.role_created',
    targetType: 'ministry_role',
    branchId,
    details: { headcount: parsed.data.headcount },
  })
  redirect(`${BACK}?ok=peran`)
}

export async function deleteRoleAction(formData: FormData) {
  const { userId, branchId } = await gate(BACK)
  const id = z.uuid().safeParse(formData.get('roleId'))
  if (!id.success) redirect(`${BACK}?galat=isian`)
  if (!(await deleteRole(branchId, id.data))) redirect(`${BACK}?galat=isian`)
  await recordAudit({
    actorUserId: userId,
    action: 'ministry.role_deleted',
    targetType: 'ministry_role',
    targetId: id.data,
    branchId,
  })
  redirect(`${BACK}?ok=peran_dihapus`)
}

/** Masukkan anggota aktif cabang ini ke tim sebuah peran. */
export async function addToPoolAction(formData: FormData) {
  const { userId, branchId } = await gate(BACK)
  const parsed = ids.safeParse({
    roleId: formData.get('roleId'),
    memberId: formData.get('memberId'),
  })
  if (!parsed.success) redirect(`${BACK}?galat=isian`)
  const m = await getMember(branchId, parsed.data.memberId)
  if (!m || m.archive || m.anonymizedAt) redirect(`${BACK}?galat=isian`)
  const r = await addToPool(branchId, parsed.data.roleId, parsed.data.memberId)
  if (r !== 'ok') redirect(`${BACK}?galat=${r === 'already' ? 'ada' : 'isian'}`)
  await recordAudit({
    actorUserId: userId,
    action: 'ministry.pool_added',
    targetType: 'ministry_role',
    targetId: parsed.data.roleId,
    branchId,
  })
  redirect(`${BACK}?ok=tim`)
}

export async function removeFromPoolAction(formData: FormData) {
  const { userId, branchId } = await gate(BACK)
  const parsed = ids.safeParse({
    roleId: formData.get('roleId'),
    memberId: formData.get('memberId'),
  })
  if (!parsed.success) redirect(`${BACK}?galat=isian`)
  if (
    !(await removeFromPool(
      branchId,
      parsed.data.roleId,
      parsed.data.memberId,
      jakartaDate(new Date()),
    ))
  )
    redirect(`${BACK}?galat=isian`)
  await recordAudit({
    actorUserId: userId,
    action: 'ministry.pool_removed',
    targetType: 'ministry_role',
    targetId: parsed.data.roleId,
    branchId,
  })
  redirect(`${BACK}?ok=tim`)
}
