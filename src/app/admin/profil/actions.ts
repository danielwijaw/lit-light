'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { getSession } from '@/lib/auth/session'
import { churchProfileFromForm } from '@/lib/church/schema'
import { recordAudit } from '@/lib/data/audit'
import { saveChurchProfile } from '@/lib/data/church'

const BASE = '/admin/profil'

export async function saveChurchProfileAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  try {
    await authorize('user.manage', null) // profil gereja = lintas cabang: Admin Gereja
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BASE}?galat=izin`)
    throw e
  }
  const parsed = churchProfileFromForm(formData)
  if (!parsed.success) redirect(`${BASE}?galat=isian`)
  await saveChurchProfile(parsed.data)
  updateTag('church')
  // Tanpa isi profil (alamat, nomor) di audit: hanya tema.
  await recordAudit({
    actorUserId: session.user.id,
    action: 'church.profile_saved',
    targetType: 'church',
    details: { theme: parsed.data.theme },
  })
  redirect(`${BASE}?ok=1`)
}
