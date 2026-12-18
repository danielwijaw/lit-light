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
  let needsCode = false
  try {
    const result = await getAuth().api.signInEmail({ body: parsed.data, headers: await headers() })
    if ('twoFactorRedirect' in result) needsCode = true
    else userId = result.user.id
  } catch {
    // pesan sengaja seragam: tidak membocorkan apakah email terdaftar
  }

  // Akun ber-MFA: sesi baru dibuat setelah kode benar (verifyMfaAction), jadi belum dicatat sebagai masuk.
  if (needsCode) redirect('/admin/masuk/verifikasi')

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

const CODE_FAILED = '/admin/masuk/verifikasi?galat=1'

/** Langkah dua masuk: kode TOTP 6 angka atau kode cadangan. Cookie langkah-1 dibawa dari signInAction. */
export async function verifyMfaAction(formData: FormData) {
  const parsed = z.string().trim().min(6).max(20).safeParse(formData.get('code'))
  if (!parsed.success) redirect(CODE_FAILED)

  let userId: string | null = null
  try {
    const api = getAuth().api
    const body = { code: parsed.data }
    const result = /^\d{6}$/.test(parsed.data)
      ? await api.verifyTOTP({ body, headers: await headers() })
      : await api.verifyBackupCode({ body, headers: await headers() })
    userId = result.user.id
  } catch {
    // seragam: tidak membedakan kode salah, kedaluwarsa, atau terkunci
  }
  await recordAudit({
    actorUserId: userId,
    action: userId ? 'auth.login' : 'auth.login_failed',
  })
  redirect(userId ? '/admin' : CODE_FAILED)
}
