import { forgetMockMember, withdrawAllConsents } from '@/lib/data/family'
import { anonymizeMember, deleteMember, type EraseResult } from '@/lib/data/members'

/** Anonimkan lalu tarik semua persetujuan aktifnya. */
export async function anonymizeSubject(
  branchId: string,
  id: string,
  now = new Date(),
): Promise<EraseResult> {
  const r = await anonymizeMember(branchId, id, now)
  if (r === 'ok') await withdrawAllConsents(id, now)
  return r
}

/** Hapus permanen jemaat; hubungan & persetujuan ikut terhapus (cascade di Postgres, dibersihkan manual di mode mock). */
export async function eraseSubject(branchId: string, id: string): Promise<EraseResult> {
  const r = await deleteMember(branchId, id)
  if (r === 'ok') forgetMockMember(id)
  return r
}
