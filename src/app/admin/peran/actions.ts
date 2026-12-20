'use server'

import { redirect } from 'next/navigation'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { grantFromForm } from '@/lib/auth/grant-schema'
import { recordAudit } from '@/lib/data/audit'
import { listBranches } from '@/lib/data/branches'
import { addGrant, removeGrant } from '@/lib/data/grants'

const BASE = '/admin/peran'
/** Setelah aksi kembali ke halaman akun yang diatur (userId dari formulir); tanpa itu, ke daftar. */
const backTo = (formData: FormData, qs: string) => {
  const id = formData.get('userId')
  return typeof id === 'string' && /^[\w-]{1,100}$/.test(id)
    ? `${BASE}/${id}?${qs}`
    : `${BASE}?${qs}`
}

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
  if (!parsed.success) redirect(backTo(formData, `galat=isian`))
  const { userId, role, branchId } = parsed.data
  if (branchId && !(await listBranches()).some((b) => b.id === branchId)) {
    redirect(backTo(formData, `galat=isian`))
  }
  const result = await addGrant(userId, { role, branchId }, user.id)
  if (result !== 'ok')
    redirect(backTo(formData, `galat=${result === 'duplicate' ? 'sudah' : 'akun'}`))
  await recordAudit({
    actorUserId: user.id,
    action: 'role.granted',
    targetType: 'user',
    targetId: userId,
    branchId,
    details: { role },
  })
  redirect(backTo(formData, `ok=diberi`))
}

export async function revokeRoleAction(formData: FormData) {
  const user = await guard()
  const parsed = grantFromForm(formData)
  if (!parsed.success) redirect(backTo(formData, `galat=isian`))
  const { userId, role, branchId } = parsed.data
  // Mencabut Admin Gereja milik sendiri tidak diizinkan lewat layar ini (cegah terkunci); minta admin lain.
  if (userId === user.id && role === 'church_admin') redirect(backTo(formData, `galat=diri`))
  const result = await removeGrant(userId, { role, branchId })
  if (result === 'last_admin') redirect(backTo(formData, `galat=terakhir`))
  if (result === 'not_found') redirect(backTo(formData, `galat=isian`))
  await recordAudit({
    actorUserId: user.id,
    action: 'role.revoked',
    targetType: 'user',
    targetId: userId,
    branchId,
    details: { role },
  })
  redirect(backTo(formData, `ok=dicabut`))
}
