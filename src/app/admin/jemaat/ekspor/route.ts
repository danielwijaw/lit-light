import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import { listAllMembers } from '@/lib/data/members'
import { membersToCsv } from '@/lib/members/export'

/** Ekspor seluruh jemaat cabang (data pribadi!): hanya `member.export` (Admin Gereja), tercatat di audit, tanpa cache. */
export async function GET() {
  const session = await getSession()
  if (!session)
    return new Response('Silakan masuk dulu.', {
      status: 401,
      headers: { 'Cache-Control': 'no-store' },
    })
  const branchId = await managedBranchId(await getGrants(session.user.id))
  try {
    if (!branchId) throw new ForbiddenError('member.export')
    await authorize('member.export', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError)
      return new Response('Peran Anda belum diizinkan mengekspor data jemaat.', {
        status: 403,
        headers: { 'Cache-Control': 'no-store' },
      })
    throw e
  }
  const members = await listAllMembers(branchId)
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.exported',
    targetType: 'member',
    targetId: null,
    branchId,
    details: { count: members.length },
  })
  return new Response(membersToCsv(members), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="jemaat.csv"',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
