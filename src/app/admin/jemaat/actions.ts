'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import { createMember, type MemberListItem, searchMembers, updateMember } from '@/lib/data/members'
import { memberFromForm } from '@/lib/members/schema'

const LIST = '/admin/jemaat'

/** authn → cabang yang dikelola → authz. Mengalihkan bila tidak berhak. */
async function guard(permission: 'member.read' | 'member.write', back: string) {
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

/** Tambah (tanpa `id`) atau ubah (dengan `id`) jemaat. Audit hanya memuat id, tidak ada nama/kontak. */
export async function saveMemberAction(formData: FormData) {
  const rawId = formData.get('id')
  const editing = rawId !== null && rawId !== ''
  const id = editing ? z.uuid().safeParse(rawId) : null
  if (id && !id.success) redirect(`${LIST}?galat=isian`)
  const back = id?.success ? `${LIST}/${id.data}` : `${LIST}/baru`

  const { session, branchId } = await guard('member.write', back)

  const parsed = memberFromForm(formData)
  if (!parsed.success) redirect(`${back}?galat=isian`)

  const result = id?.success
    ? await updateMember(branchId, id.data, parsed.data)
    : await createMember(branchId, parsed.data)
  if (!result.ok) redirect(`${back}?galat=${result.reason === 'household' ? 'rumah' : 'isian'}`)

  await recordAudit({
    actorUserId: session.user.id,
    action: id?.success ? 'member.updated' : 'member.created',
    targetType: 'member',
    targetId: result.id,
    branchId,
  })
  redirect(`${LIST}/${result.id}?ok=${id?.success ? 'diubah' : 'dibuat'}`)
}

export type SearchState = { searched: boolean; items: MemberListItem[]; error?: 'izin' | 'isian' }
const queryText = z.string().trim().min(1).max(80)

/** Pencarian lewat Server Action: kata kunci (nama) tidak pernah masuk URL. */
export async function searchMembersAction(
  _prev: SearchState,
  formData: FormData,
): Promise<SearchState> {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const branchId = await managedBranchId(await getGrants(session.user.id))
  try {
    if (!branchId) throw new ForbiddenError('member.read')
    await authorize('member.read', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) return { searched: true, items: [], error: 'izin' }
    throw e
  }
  const q = queryText.safeParse(formData.get('q'))
  if (!q.success) return { searched: true, items: [], error: 'isian' }
  return { searched: true, items: await searchMembers(branchId, q.data) }
}
