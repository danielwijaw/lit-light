'use server'

import { redirect } from 'next/navigation'
import { createGuest } from '@/lib/data/guests'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { guestFromForm } from '@/lib/guests/schema'

const BACK = '/pertama-kali'

/** Kartu tamu publik (tanpa login). Tidak ada data pribadi di URL maupun log (AGENTS.md §4). */
export async function submitGuestAction(formData: FormData) {
  // Honeypot: kolom tersembunyi yang tidak diisi manusia. Bot dibalas "berhasil" agar tidak menyesuaikan diri.
  if (String(formData.get('website') ?? '') !== '') redirect(`${BACK}?terima=1#kartu-tamu`)

  const parsed = guestFromForm(formData)
  if (!parsed.success) redirect(`${BACK}?galat=isian#kartu-tamu`)

  const branchId = await getPrimaryBranchId()
  if (!branchId) redirect(`${BACK}?galat=layanan#kartu-tamu`)

  const result = await createGuest(branchId, parsed.data)
  redirect(result === 'ok' ? `${BACK}?terima=1#kartu-tamu` : `${BACK}?galat=ramai#kartu-tamu`)
}
