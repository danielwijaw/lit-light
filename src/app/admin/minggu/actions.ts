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
import { pickedFile, uploadImage } from '@/lib/media/upload'
import { addDays, isMonday, MANUAL_PAGE_MAX } from '@/lib/weeks/content'
import { initialContent, parseWeekForm } from '@/lib/weeks/form'
import { applyStep, clampStep, savesStep, LAST_STEP } from '@/lib/weeks/wizard'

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

  const parsed = parseWeekForm(formData)
  if (!parsed) redirect(`${BACK}?minggu=${startsOn}&galat=isian`)
  // Formulir panjang tidak memuat halaman manual (D-66): jangan hapus yang sudah ditulis di wizard.
  const old = await getWeekRecord(branchId, startsOn)
  const content = { ...parsed, manualPages: old?.draft.manualPages ?? [] }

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

  let uploadError: string | null = null
  if (savesStep(step)) {
    if (step === 5) {
      // Foto halaman manual: diproses (WebP, tanpa EXIF) lalu id-nya masuk ke isian yang akan divalidasi.
      for (let i = 0; i < MANUAL_PAGE_MAX; i++) {
        const file = pickedFile(formData.get(`m${i}_file`))
        if (!file) continue
        const r = await uploadImage(file, 'photo', session.user.id)
        if (!r.ok) uploadError = r.error
        else {
          formData.set(`m${i}_mediaId`, r.id)
          formData.set(`m${i}_width`, String(r.width))
          formData.set(`m${i}_height`, String(r.height))
          formData.delete(`m${i}_nofoto`)
        }
      }
    }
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
  if (uploadError) redirect(`${at(step)}&galat=foto-${uploadError}`)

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
