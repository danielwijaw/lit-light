'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { recordAudit } from '@/lib/data/audit'
import { addRelation, grantConsent, removeRelation, withdrawConsent } from '@/lib/data/family'
import { consentInputSchema, relationFromForm } from '@/lib/members/family'
import { guard } from './guard'

const LIST = '/admin/jemaat'
const uuid = z.uuid()
const to = (id: string, q: string) => `${LIST}/${id}?${q}#keluarga`

function memberIdOf(fd: FormData): string {
  const id = uuid.safeParse(fd.get('memberId'))
  if (!id.success) redirect(`${LIST}?galat=isian`)
  return id.data
}

/** Tautkan orang tua/anak/pasangan. authn → authz (member.write) → zod → eksekusi → audit (hanya id). */
export async function addRelationAction(formData: FormData) {
  const memberId = memberIdOf(formData)
  const { session, branchId } = await guard('member.write', `${LIST}/${memberId}`)
  const parsed = relationFromForm(formData)
  if (!parsed.success) redirect(to(memberId, 'galat=isian'))

  const result = await addRelation(branchId, memberId, parsed.data)
  if (result !== 'ok')
    redirect(
      to(
        memberId,
        `galat=${result === 'not_found' ? 'isian' : result === 'cycle' ? 'lingkaran' : 'ganda'}`,
      ),
    )
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.relation_added',
    targetType: 'member',
    targetId: memberId,
    branchId,
    details: { kind: parsed.data.kind, subtype: parsed.data.subtype },
  })
  redirect(to(memberId, 'ok=hubungan'))
}

export async function removeRelationAction(formData: FormData) {
  const memberId = memberIdOf(formData)
  const { session, branchId } = await guard('member.write', `${LIST}/${memberId}`)
  const edgeId = uuid.safeParse(formData.get('edgeId'))
  if (!edgeId.success || !(await removeRelation(branchId, memberId, edgeId.data)))
    redirect(to(memberId, 'galat=isian'))
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.relation_removed',
    targetType: 'member',
    targetId: memberId,
    branchId,
  })
  redirect(to(memberId, 'ok=dilepas'))
}

const GRANT_ERRORS = {
  not_found: 'isian',
  already: 'sudah',
  wali_wajib: 'wali',
  bukan_wali: 'wali',
  dewasa_sendiri: 'isian',
} as const

/** Catat persetujuan per tujuan. Anak: wajib orang tua/wali tertaut (diperiksa di seam data). */
export async function grantConsentAction(formData: FormData) {
  const memberId = memberIdOf(formData)
  const { session, branchId } = await guard('member.write', `${LIST}/${memberId}`)
  const parsed = consentInputSchema.safeParse({
    purpose: formData.get('purpose'),
    method: formData.get('method'),
    grantedBy: formData.get('grantedBy') ?? '',
  })
  if (!parsed.success) redirect(to(memberId, 'galat=isian'))

  const result = await grantConsent(branchId, memberId, parsed.data, session.user.id)
  if (result !== 'ok') redirect(to(memberId, `galat=${GRANT_ERRORS[result]}`))
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.consent_granted',
    targetType: 'member',
    targetId: memberId,
    branchId,
    details: { purpose: parsed.data.purpose, method: parsed.data.method },
  })
  redirect(to(memberId, 'ok=setuju'))
}

export async function withdrawConsentAction(formData: FormData) {
  const memberId = memberIdOf(formData)
  const { session, branchId } = await guard('member.write', `${LIST}/${memberId}`)
  const consentId = uuid.safeParse(formData.get('consentId'))
  if (!consentId.success || !(await withdrawConsent(branchId, memberId, consentId.data)))
    redirect(to(memberId, 'galat=isian'))
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.consent_withdrawn',
    targetType: 'member',
    targetId: memberId,
    branchId,
  })
  redirect(to(memberId, 'ok=ditarik'))
}
