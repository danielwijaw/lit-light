'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { recordAudit } from '@/lib/data/audit'
import { listBranches } from '@/lib/data/branches'
import { joinBranch, transferMember } from '@/lib/data/members'
import { archiveInputSchema, BRANCH_STATUSES } from '@/lib/members/schema'
import { guard } from './guard'

const LIST = '/admin/jemaat'
const RESULT_ERRORS = { not_found: 'isian', already: 'arsip', exists: 'ada' } as const

const joinSchema = z.object({ to: z.uuid(), status: z.enum(BRANCH_STATUSES) })
const transferSchema = z.object({ to: z.uuid(), on: archiveInputSchema.shape.on })

/**
 * Cabang tujuan harus nyata, berbeda dari cabang ini, dan pengguna harus boleh menulis di sana (Sekretaris satu cabang
 * tidak bisa memasukkan orang ke cabang lain). Mengalihkan dengan galat bila tidak.
 */
async function checkTarget(to: string, branchId: string, back: string) {
  if (to === branchId || !(await listBranches()).some((b) => b.id === to))
    redirect(`${back}?galat=tujuan#cabang`)
  try {
    await authorize('member.write', to)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${back}?galat=izin#cabang`)
    throw e
  }
}

/** Daftarkan juga di cabang lain (tetap aktif di sini). Audit: id + id cabang tujuan. */
export async function joinBranchAction(formData: FormData) {
  const id = z.uuid().safeParse(formData.get('memberId'))
  if (!id.success) redirect(`${LIST}?galat=isian`)
  const back = `${LIST}/${id.data}`
  const { session, branchId } = await guard('member.write', back)
  const input = joinSchema.safeParse({ to: formData.get('to'), status: formData.get('status') })
  if (!input.success) redirect(`${back}?galat=isian#cabang`)
  await checkTarget(input.data.to, branchId, back)

  const r = await joinBranch(branchId, id.data, input.data.to, input.data.status)
  if (r !== 'ok') redirect(`${back}?galat=${RESULT_ERRORS[r]}#cabang`)
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.joined_branch',
    targetType: 'member',
    targetId: id.data,
    branchId,
    details: { to: input.data.to },
  })
  redirect(`${back}?ok=cabang`)
}

/** Pindahkan ke cabang lain: diarsipkan di sini (pindah), aktif di sana (pindahan). */
export async function transferMemberAction(formData: FormData) {
  const id = z.uuid().safeParse(formData.get('memberId'))
  if (!id.success) redirect(`${LIST}?galat=isian`)
  const back = `${LIST}/${id.data}`
  const { session, branchId } = await guard('member.write', back)
  const input = transferSchema.safeParse({ to: formData.get('to'), on: formData.get('on') })
  if (!input.success) redirect(`${back}?galat=isian#cabang`)
  await checkTarget(input.data.to, branchId, back)

  const r = await transferMember(branchId, id.data, input.data.to, input.data.on)
  if (r !== 'ok') redirect(`${back}?galat=${RESULT_ERRORS[r]}#cabang`)
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.transferred',
    targetType: 'member',
    targetId: id.data,
    branchId,
    details: { to: input.data.to },
  })
  redirect(`${LIST}?ok=dipindah`)
}
