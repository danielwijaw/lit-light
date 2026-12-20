'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { getSession } from '@/lib/auth/session'
import { branchFromForm } from '@/lib/branches/schema'
import { recordAudit } from '@/lib/data/audit'
import { createBranch, updateBranch } from '@/lib/data/branches'

const BASE = '/admin/cabang'

async function guard() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  try {
    await authorize('user.manage', null) // cabang = milik seluruh gereja: Admin Gereja
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BASE}?galat=izin`)
    throw e
  }
  return session
}

const refresh = () => {
  updateTag('church')
  updateTag('home')
}

export async function createBranchAction(formData: FormData) {
  const session = await guard()
  const parsed = branchFromForm(formData)
  if (!parsed.success) redirect(`${BASE}/baru?galat=isian`)
  const id = await createBranch(parsed.data)
  refresh()
  await recordAudit({
    actorUserId: session.user.id,
    action: 'branch.created',
    targetType: 'branch',
    targetId: id,
  })
  redirect(`${BASE}?ok=dibuat`)
}

export async function updateBranchAction(formData: FormData) {
  const session = await guard()
  const id = z.uuid().safeParse(formData.get('id'))
  const parsed = branchFromForm(formData)
  if (!id.success) redirect(`${BASE}?galat=isian`)
  if (!parsed.success || !(await updateBranch(id.data, parsed.data))) {
    redirect(`${BASE}/${id.data}?galat=isian`)
  }
  refresh()
  await recordAudit({
    actorUserId: session.user.id,
    action: 'branch.updated',
    targetType: 'branch',
    targetId: id.data,
  })
  redirect(`${BASE}?ok=1`)
}
