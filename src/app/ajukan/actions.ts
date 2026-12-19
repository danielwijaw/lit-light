'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createRequest, getType } from '@/lib/data/services'
import { notifyStaff } from '@/lib/notifications/notify'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { requestFromForm } from '@/lib/services/schema'

/** Pengajuan layanan publik (tanpa login). Isi pengajuan tidak pernah masuk URL, log, atau audit (AGENTS.md §4). */
export async function submitRequestAction(formData: FormData) {
  // Honeypot: bot dibalas "berhasil" agar tidak menyesuaikan diri.
  if (String(formData.get('website') ?? '') !== '') redirect('/ajukan')
  const id = z.uuid().safeParse(formData.get('typeId'))
  if (!id.success) redirect('/ajukan')
  const back = `/ajukan?jenis=${id.data}`

  const branchId = await getPrimaryBranchId()
  if (!branchId) redirect(`${back}&galat=layanan`)
  const type = await getType(branchId, id.data)
  if (!type || !type.active) redirect('/ajukan')
  const parsed = requestFromForm(formData, type.questions, type.kind)
  if (!parsed.success) redirect(`${back}&galat=isian`)

  const r = await createRequest(branchId, type.id, parsed.data)
  if (r.status !== 'ok') redirect(r.status === 'throttled' ? `${back}&galat=ramai` : '/ajukan')
  // Jenis saja, tanpa isi pengajuan; gagal mengirim tak menggagalkan pengajuan.
  await notifyStaff({ kind: 'pengajuan', branchId })
  redirect(`/ajukan/status/${r.token}?baru=1`)
}
