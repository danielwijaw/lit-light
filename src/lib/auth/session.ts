import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getAuth } from './auth'

type RawSession = NonNullable<Awaited<ReturnType<ReturnType<typeof getAuth>['api']['getSession']>>>

/**
 * Sesi apa adanya, kecuali akun nonaktif yang dianggap tidak punya sesi (fail-closed). Hanya untuk kerangka
 * /admin, keluar, dan layar ganti sandi; halaman dan aksi lain memakai `getSession`.
 */
export async function getRawSession(): Promise<RawSession | null> {
  const session = await getAuth().api.getSession({ headers: await headers() })
  if (!session || session.user.disabledAt) return null
  return session
}

/**
 * Sesi pengurus saat ini, atau null. Membaca cookie → harus di balik <Suspense>/rute dinamis.
 * Akun dengan sandi sementara dialihkan ke layar ganti sandi sebelum boleh membuka halaman atau aksi apa pun.
 */
export async function getSession() {
  const session = await getRawSession()
  if (session?.user.mustChangePassword) redirect('/admin/ganti-sandi')
  return session
}
