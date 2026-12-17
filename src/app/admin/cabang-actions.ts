'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { BRANCH_COOKIE, isAllBranches } from '@/lib/auth/branch'
import { getSession } from '@/lib/auth/session'
import { listBranches } from '@/lib/data/branches'
import { getGrants } from '@/lib/data/grants'

/** Hanya jalur di dalam /admin (bukan "//host" atau URL penuh) yang dipakai untuk kembali. */
const safeBack = (v: FormDataEntryValue | null) =>
  typeof v === 'string' && /^\/admin(\/[A-Za-z0-9\-_/]*)?$/.test(v) ? v : '/admin'

/** Pilih cabang kerja. Hanya untuk Admin Gereja; cabang harus nyata. Nilai cookie hanya id cabang (bukan data pribadi). */
export async function selectBranchAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const back = safeBack(formData.get('kembali'))
  if (!isAllBranches(await getGrants(session.user.id))) redirect(back)

  const id = z.uuid().safeParse(formData.get('cabang'))
  if (id.success && (await listBranches()).some((b) => b.id === id.data)) {
    ;(await cookies()).set(BRANCH_COOKIE, id.data, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/admin',
      maxAge: 60 * 60 * 24 * 365,
    })
  }
  redirect(back)
}
