'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getAuth } from '@/lib/auth/auth'
import { getRawSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { clearLoginFailures, isLoginLocked, recordLoginFailure } from '@/lib/data/login-throttle'

// Satu kolom: nama pengguna (akun buatan admin, D-70) atau email (Admin Gereja pertama dari `db:init`).
const credentials = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(200),
})

const FAILED = '/admin/masuk?galat=1'
const LOCKED = '/admin/masuk?galat=kunci'

export async function signInAction(formData: FormData) {
  const parsed = credentials.safeParse({
    identifier: formData.get('identifier'),
    password: formData.get('password'),
  })
  if (!parsed.success) redirect(FAILED)
  const { identifier, password } = parsed.data

  // Kunci sementara dicek sebelum sandi dicoba, jadi tebakan berikutnya tidak diproses sama sekali.
  if (await isLoginLocked(identifier)) {
    await recordAudit({ actorUserId: null, action: 'auth.login_locked' })
    redirect(LOCKED)
  }

  let userId: string | null = null
  let needsCode = false
  try {
    const api = getAuth().api
    const requestHeaders = await headers()
    const result = identifier.includes('@')
      ? await api.signInEmail({ body: { email: identifier, password }, headers: requestHeaders })
      : await api.signInUsername({
          body: { username: identifier, password },
          headers: requestHeaders,
        })
    if ('twoFactorRedirect' in result) needsCode = true
    else if ((result.user as { disabledAt?: Date | null }).disabledAt) {
      // Akun nonaktif: sesi yang baru terbentuk langsung ditutup dan dihitung sebagai gagal.
      await api.signOut({ headers: await headers() })
    } else userId = result.user.id
  } catch {
    // pesan sengaja seragam: tidak membocorkan apakah akun terdaftar
  }

  if (userId || needsCode) await clearLoginFailures(identifier)
  else await recordLoginFailure(identifier)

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
  const session = await getRawSession()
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
