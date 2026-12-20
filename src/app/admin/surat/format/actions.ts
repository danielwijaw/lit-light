'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { createFormat, deleteFormat, getFormat, updateFormat } from '@/lib/data/letters'
import { templateFromForm } from '@/lib/letters/schema'

const BACK = '/admin/surat/format'
const idInput = z.string().min(1).max(60)

// Format surat milik seluruh gereja: hanya Admin Gereja yang mengubah (aturan "seluruh gereja", D-42/D-44).
async function gate() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  try {
    await authorize('member.write', null)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${BACK}?galat=izin`)
    throw e
  }
  return session.user.id
}

const audit = (userId: string, action: string, id: string) =>
  recordAudit({ actorUserId: userId, action, targetType: 'letter_template', targetId: id })

/** Salin format (bawaan atau buatan) menjadi format baru bernama "<nama> (salinan)". */
export async function copyFormatAction(formData: FormData) {
  const userId = await gate()
  const id = idInput.safeParse(formData.get('id'))
  const src = id.success ? await getFormat(id.data) : null
  if (!src) redirect(`${BACK}?galat=tidak_ada`)
  let name = `${src.name} (salinan)`.slice(0, 60)
  for (let i = 2; i < 20; i++) {
    const r = await createFormat({ ...src, name })
    if (r.ok) {
      await audit(userId, 'letter.template_created', r.id)
      redirect(`${BACK}/${r.id}?ok=salin`)
    }
    name = `${src.name} (salinan ${i})`.slice(0, 60)
  }
  redirect(`${BACK}?galat=nama`)
}

export async function saveFormatAction(formData: FormData) {
  const userId = await gate()
  const parsed = templateFromForm(formData)
  const id = z.uuid().safeParse(formData.get('id'))
  if (!parsed.success || !id.success)
    redirect(id.success ? `${BACK}/${id.data}?galat=isian` : `${BACK}?galat=isian`)
  const r = await updateFormat(id.data, parsed.data)
  if (!r.ok)
    redirect(r.reason === 'exists' ? `${BACK}/${id.data}?galat=nama` : `${BACK}?galat=tidak_ada`)
  await audit(userId, 'letter.template_updated', id.data)
  redirect(`${BACK}?ok=simpan`)
}

export async function deleteFormatAction(formData: FormData) {
  const userId = await gate()
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success || !(await deleteFormat(id.data))) redirect(`${BACK}?galat=tidak_ada`)
  await audit(userId, 'letter.template_deleted', id.data)
  redirect(`${BACK}?ok=hapus`)
}
