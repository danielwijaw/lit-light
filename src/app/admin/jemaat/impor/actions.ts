'use server'

import { redirect } from 'next/navigation'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import { type ImportReport, importMembers } from '@/lib/data/members-import'
import { parseMemberCsv } from '@/lib/members/import'

export type ImportState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'done'; imported: boolean; report: ImportReport }

/** Periksa dulu (`check`) atau simpan (`import`). authn → authz (member.write) → parse/validasi → eksekusi → audit (hanya hitungan). */
export async function importMembersAction(
  _prev: ImportState,
  formData: FormData,
): Promise<ImportState> {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const branchId = await managedBranchId(await getGrants(session.user.id))
  try {
    if (!branchId) throw new ForbiddenError('member.write')
    await authorize('member.write', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError)
      return { status: 'error', message: 'Peran Anda belum diizinkan mengimpor jemaat.' }
    throw e
  }

  const raw = formData.get('csv')
  const parsed = parseMemberCsv(typeof raw === 'string' ? raw : '')
  if (parsed.fatal) return { status: 'error', message: parsed.fatal }

  const imported = formData.get('intent') === 'import'
  const report = await importMembers(branchId, parsed.rows, !imported)
  if (imported) {
    await recordAudit({
      actorUserId: session.user.id,
      action: 'member.imported',
      targetType: 'member',
      targetId: null,
      branchId,
      details: {
        created: report.created,
        duplicates: report.duplicates.length,
        errors: report.errors.length,
      },
    })
  }
  return { status: 'done', imported, report }
}
