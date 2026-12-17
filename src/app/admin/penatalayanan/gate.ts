import { redirect } from 'next/navigation'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'

/** authn → cabang kerja → authz `schedule.manage`; mengalihkan bila gagal. */
export async function gate(back: string) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const branchId = await managedBranchId(await getGrants(session.user.id))
  if (!branchId) redirect(`${back}?galat=izin`)
  try {
    await authorize('schedule.manage', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${back}?galat=izin`)
    throw e
  }
  return { userId: session.user.id, branchId }
}
