'use server'

import { redirect } from 'next/navigation'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import { saveRetention } from '@/lib/data/retention'
import { retentionFromForm } from '@/lib/retention/schema'

const BASE = '/admin/retensi'

export async function saveRetentionAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const branchId = await managedBranchId(await getGrants(session.user.id))
  if (!branchId) redirect(`${BASE}?galat=izin`)
  try {
    await authorize('user.manage', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BASE}?galat=izin`)
    throw e
  }
  const parsed = retentionFromForm(formData)
  if (!parsed.success) redirect(`${BASE}?galat=isian`)
  await saveRetention(branchId, parsed.data)
  await recordAudit({
    actorUserId: session.user.id,
    action: 'retention.settings_saved',
    targetType: 'retention',
    branchId,
    details: { ...parsed.data },
  })
  redirect(`${BASE}?ok=1`)
}
