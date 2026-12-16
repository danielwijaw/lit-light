import { redirect } from 'next/navigation'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import { getSession } from './session'
import { can, type Permission } from './permissions'

export class ForbiddenError extends Error {
  constructor(readonly permission: Permission) {
    super(`Tidak berwenang: ${permission}`)
    this.name = 'ForbiddenError'
  }
}

/**
 * Langkah "authn → authz" untuk Server Action/halaman pengurus (AGENTS.md §3).
 * Tanpa sesi → ke halaman masuk. Tanpa izin → tercatat di audit lalu ditolak (fail-closed).
 */
export async function authorize(permission: Permission, branchId: string | null) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  if (!can(user, permission, branchId)) {
    await recordAudit({
      actorUserId: user.id,
      action: 'authz.denied',
      targetType: 'permission',
      targetId: permission,
      branchId,
    })
    throw new ForbiddenError(permission)
  }
  return user
}
