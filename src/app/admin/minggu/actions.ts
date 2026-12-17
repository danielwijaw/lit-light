'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getChurchProfile } from '@/lib/data/church'
import { getGrants } from '@/lib/data/grants'
import { getWeekRecord, publishWeek, saveWeekDraft } from '@/lib/data/weeks'
import { addDays, isMonday } from '@/lib/weeks/content'
import { initialContent, parseWeekForm } from '@/lib/weeks/form'
import { applyStep, clampStep, FIELD_STEPS, LAST_STEP } from '@/lib/weeks/wizard'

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

const wizardIntent = (v: FormDataEntryValue | null) =>
  (['prev', 'exit', 'publish'] as const).find((x) => x === v) ?? 'next'

/**
 * Satu langkah wizard "Siapkan Minggu": simpan isian langkah itu ke draf, lalu maju/mundur/keluar/terbitkan.
 * Urutan sama dengan `saveWeekAction`: authn → authz → validasi → eksekusi → audit.
 */
export async function wizardAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const branchId = await managedBranchId(await getGrants(session.user.id))
  const startsOn = String(formData.get('startsOn') ?? '')
  if (!branchId || !isMonday(startsOn)) redirect(`${BACK}?galat=cabang`)

  const step = clampStep(formData.get('step'))
  const intent = wizardIntent(formData.get('intent'))
  const at = (n: number) => `${BACK}?minggu=${startsOn}&langkah=${n}`

  try {
    await authorize(intent === 'publish' ? 'week.publish' : 'announcement.write', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${at(step)}&galat=izin`)
    throw e
  }

  if (step <= FIELD_STEPS) {
    const [record, previous, church] = await Promise.all([
      getWeekRecord(branchId, startsOn),
      getWeekRecord(branchId, addDays(startsOn, -7)),
      getChurchProfile(),
    ])
    const current = initialContent(
      record?.draft ?? null,
      previous?.draft ?? null,
      church?.serviceTimes ?? [],
    )
    const next = applyStep(current, step, formData)
    if (!next) redirect(`${at(step)}&galat=isian`)
    await saveWeekDraft(branchId, startsOn, next)
    await recordAudit({
      actorUserId: session.user.id,
      action: 'week.draft_saved',
      targetType: 'week',
      targetId: startsOn,
      branchId,
    })
  }

  if (intent === 'publish') {
    if (!(await publishWeek(branchId, startsOn))) redirect(`${at(1)}&galat=belum`)
    updateTag('home')
    updateTag(`week:${branchId}`)
    await recordAudit({
      actorUserId: session.user.id,
      action: 'week.published',
      targetType: 'week',
      targetId: startsOn,
      branchId,
    })
    redirect(`${at(LAST_STEP)}&ok=terbit`)
  }
  if (intent === 'exit') redirect('/admin')
  redirect(at(intent === 'prev' ? Math.max(step - 1, 1) : Math.min(step + 1, LAST_STEP)))
}
