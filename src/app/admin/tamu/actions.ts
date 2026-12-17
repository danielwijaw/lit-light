'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import { setGuestStatus } from '@/lib/data/guests'
import { GUEST_STATUSES } from '@/lib/guests/schema'

const BACK = '/admin/tamu'
const input = z.object({ id: z.uuid(), status: z.enum(GUEST_STATUSES) })

/** Ubah status tindak lanjut tamu. authn → authz (guest.manage) → validasi → ubah → audit (tanpa data pribadi). */
export async function setGuestStatusAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const branchId = await managedBranchId(await getGrants(session.user.id))
  if (!branchId) redirect(`${BACK}?galat=izin`)
  try {
    await authorize('guest.manage', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BACK}?galat=izin`)
    throw e
  }

  const parsed = input.safeParse({ id: formData.get('id'), status: formData.get('status') })
  if (!parsed.success) redirect(`${BACK}?galat=isian`)

  const found = await setGuestStatus(branchId, parsed.data.id, parsed.data.status)
  if (!found) redirect(`${BACK}?galat=isian`)

  await recordAudit({
    actorUserId: session.user.id,
    action: 'guest.status_changed',
    targetType: 'guest',
    targetId: parsed.data.id,
    branchId,
    details: { status: parsed.data.status },
  })
  redirect(BACK)
}
