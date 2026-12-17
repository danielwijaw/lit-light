'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { recordAudit } from '@/lib/data/audit'
import { anonymizeSubject, eraseSubject } from '@/lib/data/erasure'
import { guard } from './guard'

const LIST = '/admin/jemaat'
const ERASE_WORD = 'HAPUS'

const RESULT_ERRORS = { not_found: 'isian', already: 'anonim', multi_cabang: 'cabang' } as const

/** Anonimkan: butuh member.erase dan centang "mengerti". Tidak bisa dibatalkan. Audit hanya id. */
export async function anonymizeMemberAction(formData: FormData) {
  const id = z.uuid().safeParse(formData.get('memberId'))
  if (!id.success) redirect(`${LIST}?galat=isian`)
  const back = `${LIST}/${id.data}`
  const { session, branchId } = await guard('member.erase', back)
  if (formData.get('mengerti') !== 'ya') redirect(`${back}?galat=konfirmasi#hak-data`)

  const r = await anonymizeSubject(branchId, id.data)
  if (r !== 'ok') redirect(`${back}?galat=${RESULT_ERRORS[r]}#hak-data`)
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.anonymized',
    targetType: 'member',
    targetId: id.data,
    branchId,
  })
  redirect(`${back}?ok=anonim`)
}

/** Hapus permanen: butuh member.erase dan mengetik kata HAPUS. Setelah itu halaman jemaat tidak ada lagi. */
export async function eraseMemberAction(formData: FormData) {
  const id = z.uuid().safeParse(formData.get('memberId'))
  if (!id.success) redirect(`${LIST}?galat=isian`)
  const back = `${LIST}/${id.data}`
  const { session, branchId } = await guard('member.erase', back)
  if (formData.get('konfirmasi') !== ERASE_WORD) redirect(`${back}?galat=konfirmasi#hak-data`)

  const r = await eraseSubject(branchId, id.data)
  if (r !== 'ok') redirect(`${back}?galat=${RESULT_ERRORS[r]}#hak-data`)
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.erased',
    targetType: 'member',
    targetId: id.data,
    branchId,
  })
  redirect(`${LIST}?ok=dihapus`)
}
