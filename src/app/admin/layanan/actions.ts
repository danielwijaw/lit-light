'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import {
  createType,
  deleteType,
  seedDefaultTypes,
  setTypeActive,
  updateType,
} from '@/lib/data/services'
import { typeFromForm } from '@/lib/services/schema'

const BACK = '/admin/layanan'
const idInput = z.uuid()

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

const audit = (
  userId: string,
  branchId: string,
  action: string,
  targetId: string | null,
  details: Record<string, string | number | boolean> = {},
) =>
  recordAudit({
    actorUserId: userId,
    action,
    targetType: 'service_type',
    targetId,
    branchId,
    details,
  })

export async function createTypeAction(formData: FormData) {
  const { userId, branchId } = await gate()
  const parsed = typeFromForm(formData)
  if (!parsed.success) redirect(`${BACK}/baru?galat=isian`)
  if ((await createType(branchId, parsed.data)) === 'exists') redirect(`${BACK}/baru?galat=ada`)
  await audit(userId, branchId, 'service.type_created', null)
  redirect(BACK)
}

export async function updateTypeAction(formData: FormData) {
  const { userId, branchId } = await gate()
  const id = idInput.safeParse(formData.get('id'))
  const parsed = typeFromForm(formData)
  if (!id.success) redirect(`${BACK}?galat=isian`)
  const back = `${BACK}/${id.data}`
  if (!parsed.success) redirect(`${back}?galat=isian`)
  const r = await updateType(branchId, id.data, parsed.data)
  if (r === 'exists') redirect(`${back}?galat=ada`)
  if (r !== 'ok') redirect(`${back}?galat=isian`)
  await audit(userId, branchId, 'service.type_updated', id.data)
  redirect(BACK)
}

export async function toggleTypeAction(formData: FormData) {
  const { userId, branchId } = await gate()
  const id = idInput.safeParse(formData.get('id'))
  if (!id.success) redirect(`${BACK}?galat=isian`)
  const active = formData.get('active') === '1'
  if (!(await setTypeActive(branchId, id.data, active))) redirect(`${BACK}?galat=isian`)
  await audit(userId, branchId, 'service.type_toggled', id.data, { active })
  redirect(BACK)
}

export async function deleteTypeAction(formData: FormData) {
  const { userId, branchId } = await gate()
  const id = idInput.safeParse(formData.get('id'))
  if (!id.success) redirect(`${BACK}?galat=isian`)
  const r = await deleteType(branchId, id.data)
  if (r === 'in_use') redirect(`${BACK}/${id.data}?galat=dipakai`)
  if (r !== 'ok') redirect(`${BACK}?galat=isian`)
  await audit(userId, branchId, 'service.type_deleted', id.data)
  redirect(BACK)
}

export async function seedTypesAction() {
  const { userId, branchId } = await gate()
  const added = await seedDefaultTypes(branchId)
  await audit(userId, branchId, 'service.type_seeded', null, { added })
  redirect(BACK)
}
