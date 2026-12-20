import { redirect } from 'next/navigation'
import { getRawSession } from '@/lib/auth/session'
import { GantiSandiForm } from './GantiSandiForm'
import { AdminPage } from '@/components/admin/AdminPage'

export const instant = false
export const metadata = { title: 'Ganti kata sandi' }

export default async function GantiSandiPage() {
  const session = await getRawSession()
  if (!session) redirect('/admin/masuk')
  const forced = session.user.mustChangePassword === true
  return (
    <AdminPage
      title="Ganti kata sandi"
      width="narrow"
      back={forced ? undefined : { href: '/admin/keamanan', label: 'Keamanan akun' }}
    >
      <p>
        {forced
          ? 'Kata sandi Anda masih sementara. Buat kata sandi baru dulu sebelum melanjutkan.'
          : 'Setelah diganti, perangkat lain yang sedang masuk dengan akun ini akan keluar.'}
      </p>
      <GantiSandiForm />
    </AdminPage>
  )
}
