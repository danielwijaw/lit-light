'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { getSession } from '@/lib/auth/session'
import {
  applyProfileStep,
  clampSetupStep,
  LAST_SETUP_STEP,
  serviceTimesFromForm,
} from '@/lib/church/setup'
import { recordAudit } from '@/lib/data/audit'
import { applyLogoForm } from '@/lib/media/logo'
import { getMedia } from '@/lib/data/media'
import { getStorage } from '@/lib/storage'
import { suggestThemeFromLogo } from '@/lib/theme/from-logo'
import {
  getChurchProfile,
  saveChurchProfile,
  saveServiceTimes,
  setSetupStep,
} from '@/lib/data/church'

const BASE = '/admin/persiapan'
const intentOf = (v: FormDataEntryValue | null) =>
  (['prev', 'exit', 'saran'] as const).find((x) => x === v) ?? 'next'

/**
 * Satu langkah wizard awal: simpan isian langkah itu, catat kemajuan, lalu maju/mundur/keluar.
 * Urutan: authn → authz (Admin Gereja) → validasi → eksekusi → audit.
 */
export async function persiapanAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const step = clampSetupStep(formData.get('step'))
  const intent = intentOf(formData.get('intent'))
  const at = (n: number) => `${BASE}?langkah=${n}`
  try {
    await authorize('user.manage', null) // profil dan jadwal gereja = lintas cabang
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${at(step)}&galat=izin`)
    throw e
  }

  let logoError: string | null = null
  if (intent === 'saran') {
    // "Ambil dari logo": hanya menyarankan preset (belum disimpan sampai pengurus menekan Simpan & lanjut).
    const church = await getChurchProfile()
    const media = church?.logoMediaId ? await getMedia(church.logoMediaId) : null
    const file = media ? await getStorage().get(media.key) : null
    const theme = file ? await suggestThemeFromLogo(file.bytes) : null
    redirect(
      theme ? `${at(step)}&saran=${theme}` : `${at(step)}&galat=${file ? 'warna' : 'tanpa-logo'}`,
    )
  }
  if (intent !== 'prev') {
    const church = await getChurchProfile()
    if (!church) redirect(`${at(step)}&galat=isian`)
    if (step === 3) {
      const times = serviceTimesFromForm(formData)
      if (!times) redirect(`${at(step)}&galat=isian`)
      await saveServiceTimes(times)
    } else {
      const next = applyProfileStep(church, step, formData)
      if (!next) redirect(`${at(step)}&galat=isian`)
      await saveChurchProfile(next)
      if (step === 1) logoError = await applyLogoForm(formData, session.user.id)
    }
    await setSetupStep(step)
    updateTag('church')
    updateTag('home')
    // Tanpa isi profil di audit (nama, alamat, nomor): hanya nomor langkah.
    await recordAudit({
      actorUserId: session.user.id,
      action: 'church.setup_step',
      targetType: 'church',
      details: { step },
    })
  }

  // Logo ditolak: isian lain sudah tersimpan, tetap di langkah ini supaya pesannya terbaca.
  if (logoError) redirect(`${at(step)}&galat=logo-${logoError}`)
  if (intent === 'exit') redirect('/admin')
  if (intent === 'prev') redirect(at(Math.max(step - 1, 1)))
  redirect(step >= LAST_SETUP_STEP ? '/admin?ok=persiapan' : at(step + 1))
}
