'use server'

import { redirect } from 'next/navigation'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getWelcome, saveWelcome } from '@/lib/data/welcome'
import { welcomeFromForm, type Welcome } from '@/lib/guests/welcome'
import { pickedFile, uploadImage } from '@/lib/media/upload'

const BASE = '/admin/sambutan'

/** Simpan isian halaman "Pertama kali datang". Urutan: authn → authz → validasi → eksekusi → audit. */
export async function saveWelcomeAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  try {
    await authorize('user.manage', null) // isi sambutan berlaku untuk seluruh gereja: Admin Gereja
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BASE}?galat=izin`)
    throw e
  }

  // Foto: berkas baru menggantikan; "buang" melepas; selain itu foto lama dipertahankan.
  let photo: Welcome['photo'] = (await getWelcome()).photo
  let uploadError: string | null = null
  const file = pickedFile(formData.get('photoFile'))
  if (file) {
    const r = await uploadImage(file, 'photo', session.user.id)
    if (r.ok) photo = { mediaId: r.id, width: r.width, height: r.height, alt: '' }
    else uploadError = r.error
  } else if (formData.get('photoRemove') === 'on') photo = null
  if (photo) photo = { ...photo, alt: String(formData.get('photoAlt') ?? '').trim() }

  const parsed = welcomeFromForm(formData, photo)
  if (!parsed.ok) redirect(`${BASE}?galat=isian`)
  await saveWelcome(parsed.data)
  // Tanpa isi (nomor WA penyambut) di audit.
  await recordAudit({
    actorUserId: session.user.id,
    action: 'welcome.saved',
    targetType: 'church',
  })
  redirect(uploadError ? `${BASE}?galat=foto-${uploadError}` : `${BASE}?ok=1`)
}
