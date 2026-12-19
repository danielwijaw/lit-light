'use server'

import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getAuth } from '@/lib/auth/auth'
import { checkPassword, PASSWORD_PROBLEM_TEXT } from '@/lib/auth/passwords'
import { getRawSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { clearMustChangePassword } from '@/lib/data/staff-accounts'

export type GantiSandiState = { status: 'idle' } | { status: 'galat'; pesan: string }
const galat = (pesan: string): GantiSandiState => ({ status: 'galat', pesan })

const schema = z.object({
  current: z.string().min(1).max(200),
  next: z.string().max(500),
  confirm: z.string().max(500),
})

/**
 * Ganti sandi sendiri, juga jalur wajib untuk sandi sementara. Memakai sesi mentah supaya akun yang masih
 * ber-sandi sementara bisa sampai ke sini (halaman lain mengalihkannya ke layar ini).
 * Sesi lain akun ini dicabut; sesi sekarang tetap.
 */
export async function changePasswordAction(
  _prev: GantiSandiState,
  formData: FormData,
): Promise<GantiSandiState> {
  const session = await getRawSession()
  if (!session) redirect('/admin/masuk')
  const parsed = schema.safeParse({
    current: formData.get('current'),
    next: formData.get('next'),
    confirm: formData.get('confirm'),
  })
  if (!parsed.success) return galat('Isian belum lengkap.')
  const { current, next, confirm } = parsed.data
  if (next !== confirm) return galat('Kata sandi baru dan ulangannya belum sama.')
  const problem = checkPassword(next, session.user.username ?? undefined)
  if (problem) return galat(PASSWORD_PROBLEM_TEXT[problem])
  if (next === current) return galat('Pilih kata sandi yang berbeda dari yang sekarang.')

  const requestHeaders = await headers()
  try {
    await getAuth().api.changePassword({
      body: { currentPassword: current, newPassword: next, revokeOtherSessions: true },
      headers: requestHeaders,
    })
  } catch {
    return galat('Kata sandi sekarang belum tepat.')
  }
  await clearMustChangePassword(session.user.id)
  await recordAudit({
    actorUserId: session.user.id,
    action: 'auth.password_changed',
    targetType: 'user',
    targetId: session.user.id,
  })
  // Cookie sesi baru (hasil changePassword) memuat salinan pengguna; mode demo memakai cookie cache, jadi
  // salin ulang dari database supaya penanda "wajib ganti sandi" tidak basi. Harus memakai cookie BARU:
  // header permintaan masih membawa sesi lama yang sudah dicabut dan akan menghapus cookie baru.
  const fresh = new Headers({ cookie: (await cookies()).toString() })
  await getAuth().api.getSession({ headers: fresh, query: { disableCookieCache: true } })
  redirect('/admin')
}
