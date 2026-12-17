'use server'

import { redirect } from 'next/navigation'
import { createPrayer } from '@/lib/data/prayer'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { prayerFromForm } from '@/lib/prayer/schema'

const BACK = '/doa'

/** Permohonan doa publik (tanpa login). Isi doa tidak pernah masuk URL, log, atau audit (AGENTS.md §4). */
export async function submitPrayerAction(formData: FormData) {
  // Honeypot: bot dibalas "berhasil" agar tidak menyesuaikan diri.
  if (String(formData.get('website') ?? '') !== '') redirect(`${BACK}?terima=1`)

  const parsed = prayerFromForm(formData)
  if (!parsed.success) redirect(`${BACK}?galat=isian`)

  const branchId = await getPrimaryBranchId()
  if (!branchId) redirect(`${BACK}?galat=layanan`)

  const result = await createPrayer(branchId, parsed.data)
  redirect(result === 'ok' ? `${BACK}?terima=1` : `${BACK}?galat=ramai`)
}
