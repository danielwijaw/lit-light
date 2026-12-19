'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { usernameSchema } from '@/lib/auth/passwords'
import { recordAudit } from '@/lib/data/audit'
import { createStaffAccount, resetStaffPassword, setStaffDisabled } from '@/lib/data/staff-accounts'
import { notifyStaff } from '@/lib/notifications/notify'

const BASE = '/admin/pengurus'

export type PengurusState =
  | { status: 'idle' }
  | { status: 'dibuat'; username: string; password: string }
  | { status: 'direset'; password: string }
  | { status: 'galat'; pesan: string }

const galat = (pesan: string): PengurusState => ({ status: 'galat', pesan })

// Urutan: authn → authz (Admin Gereja, lintas cabang) → validasi → eksekusi → audit (hanya id, tanpa nama/sandi).
async function guard() {
  try {
    return await authorize('user.manage', null)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BASE}?galat=izin`)
    throw e
  }
}

const createSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 huruf.').max(80, 'Nama maksimal 80 huruf.'),
  username: usernameSchema,
})

export async function createStaffAction(
  _prev: PengurusState,
  formData: FormData,
): Promise<PengurusState> {
  const user = await guard()
  const parsed = createSchema.safeParse({
    name: formData.get('name'),
    username: formData.get('username'),
  })
  if (!parsed.success) return galat(parsed.error.issues[0]?.message ?? 'Isian belum valid.')
  const result = await createStaffAccount(parsed.data)
  if (result.status === 'username_taken') return galat('Nama pengguna itu sudah dipakai.')
  await recordAudit({
    actorUserId: user.id,
    action: 'staff.created',
    targetType: 'user',
    targetId: result.userId,
  })
  revalidatePath(BASE)
  return { status: 'dibuat', username: parsed.data.username, password: result.password }
}

const idSchema = z.string().trim().min(1).max(100)

export async function resetStaffPasswordAction(
  _prev: PengurusState,
  formData: FormData,
): Promise<PengurusState> {
  const user = await guard()
  const id = idSchema.safeParse(formData.get('userId'))
  if (!id.success) return galat('Akun tidak ditemukan.')
  const result = await resetStaffPassword(id.data)
  if (result.status === 'no_user') return galat('Akun tidak ditemukan.')
  if (result.status === 'disabled')
    return galat('Akun nonaktif. Aktifkan dulu sebelum mereset sandi.')
  await recordAudit({
    actorUserId: user.id,
    action: 'staff.password_reset',
    targetType: 'user',
    targetId: id.data,
  })
  await notifyStaff({ kind: 'sandi_direset', branchId: null, toUserId: id.data })
  revalidatePath(BASE)
  return { status: 'direset', password: result.password }
}

export async function setStaffDisabledAction(formData: FormData) {
  const user = await guard()
  const id = idSchema.safeParse(formData.get('userId'))
  if (!id.success) redirect(`${BASE}?galat=akun`)
  const disable = formData.get('disable') === '1'
  const result = await setStaffDisabled(id.data, disable, user.id)
  if (result !== 'ok') redirect(`${BASE}?galat=${result === 'no_user' ? 'akun' : result}`)
  await recordAudit({
    actorUserId: user.id,
    action: disable ? 'staff.disabled' : 'staff.enabled',
    targetType: 'user',
    targetId: id.data,
  })
  redirect(`${BASE}?ok=${disable ? 'nonaktif' : 'aktif'}`)
}
