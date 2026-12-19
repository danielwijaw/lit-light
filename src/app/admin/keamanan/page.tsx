import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { MfaForm } from './MfaForm'

export const instant = false
export const metadata = { title: 'Keamanan akun — Lit Light' }

export default async function KeamananPage() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const enabled = Boolean((session.user as { twoFactorEnabled?: boolean }).twoFactorEnabled)
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Keamanan akun</h1>
      <p>
        MFA (verifikasi dua langkah) menambah kode dari HP saat masuk. Sangat dianjurkan untuk Admin
        Gereja dan Bendahara, karena akun mereka mengatur data jemaat dan keuangan.
      </p>
      <MfaForm enabled={enabled} />
      <p>
        <Link className="underline" href="/admin/ganti-sandi">
          Ganti kata sandi
        </Link>
      </p>
      <Link className="underline" href="/admin">
        Kembali ke dasbor
      </Link>
    </main>
  )
}
