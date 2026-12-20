import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { MfaForm } from './MfaForm'
import { BTN_SECONDARY } from '@/components/ui'
import { AdminPage, Panel } from '@/components/admin/AdminPage'

export const instant = false
export const metadata = { title: 'Keamanan akun' }

export default async function KeamananPage() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const enabled = Boolean((session.user as { twoFactorEnabled?: boolean }).twoFactorEnabled)
  return (
    <AdminPage title="Keamanan akun" description="Lindungi akun pengurus Anda.">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Verifikasi dua langkah (MFA)">
          <p>
            MFA menambah kode dari HP saat masuk. Sangat dianjurkan untuk Admin Gereja dan
            Bendahara, karena akun mereka mengatur data jemaat dan keuangan.
          </p>
          <MfaForm enabled={enabled} />
        </Panel>
        <Panel title="Kata sandi">
          <p>Ganti kata sandi secara berkala, dan jangan dipakai di tempat lain.</p>
          <div>
            <Link className={BTN_SECONDARY} href="/admin/ganti-sandi">
              Ganti kata sandi
            </Link>
          </div>
        </Panel>
      </div>
    </AdminPage>
  )
}
