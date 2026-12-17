import { redirect } from 'next/navigation'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'

/** authn → cabang yang dikelola → authz. Mengalihkan ke `back?galat=izin` bila tidak berhak. */
export async function guard(
  permission: 'member.read' | 'member.write' | 'member.erase',
  back: string,
) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const branchId = await managedBranchId(await getGrants(session.user.id))
  if (!branchId) redirect(`${back}?galat=izin`)
  try {
    await authorize(permission, branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${back}?galat=izin`)
    throw e
  }
  return { session, branchId }
}
