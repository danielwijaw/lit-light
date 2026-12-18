'use server'

import { redirect } from 'next/navigation'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { grantFromForm } from '@/lib/auth/grant-schema'
import { recordAudit } from '@/lib/data/audit'
import { listBranches } from '@/lib/data/branches'
import { addGrant, removeGrant } from '@/lib/data/grants'

const BASE = '/admin/peran'

// Urutan: authn → authz (Admin Gereja, lintas cabang) → validasi → eksekusi → audit (hanya id dan kode peran).
async function guard() {
  try {
    return await authorize('user.manage', null)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BASE}?galat=izin`)
    throw e
  }
}

export async function grantRoleAction(formData: FormData) {
  const user = await guard()
  const parsed = grantFromForm(formData)
  if (!parsed.success) redirect(`${BASE}?galat=isian`)
  const { userId, role, branchId } = parsed.data
  if (branchId && !(await listBranches()).some((b) => b.id === branchId)) {
    redirect(`${BASE}?galat=isian`)
  }
  const result = await addGrant(userId, { role, branchId }, user.id)
  if (result !== 'ok') redirect(`${BASE}?galat=${result === 'duplicate' ? 'sudah' : 'akun'}`)
  await recordAudit({
    actorUserId: user.id,
    action: 'role.granted',
    targetType: 'user',
    targetId: userId,
    branchId,
    details: { role },
  })
  redirect(`${BASE}?ok=diberi`)
}

export async function revokeRoleAction(formData: FormData) {
  const user = await guard()
  const parsed = grantFromForm(formData)
  if (!parsed.success) redirect(`${BASE}?galat=isian`)
  const { userId, role, branchId } = parsed.data
  // Mencabut Admin Gereja milik sendiri tidak diizinkan lewat layar ini (cegah terkunci); minta admin lain.
  if (userId === user.id && role === 'church_admin') redirect(`${BASE}?galat=diri`)
  const result = await removeGrant(userId, { role, branchId })
  if (result === 'last_admin') redirect(`${BASE}?galat=terakhir`)
  if (result === 'not_found') redirect(`${BASE}?galat=isian`)
  await recordAudit({
    actorUserId: user.id,
    action: 'role.revoked',
    targetType: 'user',
    targetId: userId,
    branchId,
    details: { role },
  })
  redirect(`${BASE}?ok=dicabut`)
}
