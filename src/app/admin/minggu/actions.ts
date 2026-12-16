'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import { publishWeek, saveWeekDraft } from '@/lib/data/weeks'
import { isMonday } from '@/lib/weeks/content'
import { parseWeekForm } from '@/lib/weeks/form'

const BACK = '/admin/minggu'

/** Simpan draf atau terbitkan Minggu Ini. Urutan: authn → authz → validasi → eksekusi → audit (AGENTS.md §3). */
export async function saveWeekAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const branchId = await managedBranchId(await getGrants(session.user.id))
  const startsOn = String(formData.get('startsOn') ?? '')
  if (!branchId || !isMonday(startsOn)) redirect(`${BACK}?galat=cabang`)

  const publish = formData.get('intent') === 'publish'
  try {
    await authorize(publish ? 'week.publish' : 'announcement.write', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BACK}?minggu=${startsOn}&galat=izin`)
    throw e
  }

  const content = parseWeekForm(formData)
  if (!content) redirect(`${BACK}?minggu=${startsOn}&galat=isian`)

  await saveWeekDraft(branchId, startsOn, content)
  if (publish) {
    await publishWeek(branchId, startsOn)
    // beranda & mode tayang dibaca dari cache; buang segera supaya yang terbit langsung terlihat
    updateTag('home')
    updateTag(`week:${branchId}`)
  }

  await recordAudit({
    actorUserId: session.user.id,
    action: publish ? 'week.published' : 'week.draft_saved',
    targetType: 'week',
    targetId: startsOn,
    branchId,
  })
  redirect(`${BACK}?minggu=${startsOn}&ok=${publish ? 'terbit' : 'draf'}`)
}
