import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getFamily, listConsents } from '@/lib/data/family'
import { getGrants } from '@/lib/data/grants'
import { getMember } from '@/lib/data/members'
import { subjectData } from '@/lib/members/subject'

const NO_STORE = { 'Cache-Control': 'no-store' }

/** Unduh salinan data satu jemaat (hak akses subjek data). Hanya `member.export`, tercatat di audit, tanpa cache. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) return new Response('Silakan masuk dulu.', { status: 401, headers: NO_STORE })
  const branchId = await managedBranchId(await getGrants(session.user.id))
  try {
    if (!branchId) throw new ForbiddenError('member.export')
    await authorize('member.export', branchId)
  } catch (e) {
    if (e instanceof ForbiddenError)
      return new Response('Peran Anda belum diizinkan mengunduh data jemaat.', {
        status: 403,
        headers: NO_STORE,
      })
    throw e
  }

  const id = z.uuid().safeParse((await ctx.params).id)
  const member = id.success ? await getMember(branchId, id.data) : null
  if (!id.success || !member)
    return new Response('Jemaat tidak ditemukan.', { status: 404, headers: NO_STORE })

  const [family, consents] = await Promise.all([
    getFamily(branchId, id.data),
    listConsents(branchId, id.data),
  ])
  await recordAudit({
    actorUserId: session.user.id,
    action: 'member.data_exported',
    targetType: 'member',
    targetId: id.data,
    branchId,
  })
  return new Response(JSON.stringify(subjectData(member, family, consents, new Date()), null, 2), {
    headers: {
      ...NO_STORE,
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="data-jemaat.json"',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
