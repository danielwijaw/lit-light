import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getRawSession } from '@/lib/auth/session'
import { GantiSandiForm } from './GantiSandiForm'

export const instant = false
export const metadata = { title: 'Ganti kata sandi — Lit Light' }

export default async function GantiSandiPage() {
  const session = await getRawSession()
  if (!session) redirect('/admin/masuk')
  const forced = session.user.mustChangePassword === true
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Ganti kata sandi</h1>
      <p>
        {forced
          ? 'Kata sandi Anda masih sementara. Buat kata sandi baru dulu sebelum melanjutkan.'
          : 'Setelah diganti, perangkat lain yang sedang masuk dengan akun ini akan keluar.'}
      </p>
      <GantiSandiForm />
      {!forced && (
        <Link className="underline" href="/admin/keamanan">
          Kembali ke keamanan akun
        </Link>
      )}
    </main>
  )
}
