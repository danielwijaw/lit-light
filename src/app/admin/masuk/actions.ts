'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getAuth } from '@/lib/auth/auth'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'

const credentials = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
})

const FAILED = '/admin/masuk?galat=1'

export async function signInAction(formData: FormData) {
  const parsed = credentials.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })
  if (!parsed.success) redirect(FAILED)

  let userId: string | null = null
  try {
    const result = await getAuth().api.signInEmail({ body: parsed.data, headers: await headers() })
    userId = result.user.id
  } catch {
    // pesan sengaja seragam: tidak membocorkan apakah email terdaftar
  }

  // Audit tanpa email/nama: hanya id akun (berhasil) atau tanpa identitas (gagal).
  await recordAudit({
    actorUserId: userId,
    action: userId ? 'auth.login' : 'auth.login_failed',
  })
  redirect(userId ? '/admin' : FAILED)
}

export async function signOutAction() {
  const session = await getSession()
  if (session) await recordAudit({ actorUserId: session.user.id, action: 'auth.logout' })
  await getAuth().api.signOut({ headers: await headers() })
  redirect('/admin/masuk')
}
