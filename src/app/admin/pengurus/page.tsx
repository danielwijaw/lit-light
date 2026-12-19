import Link from 'next/link'
import { redirect } from 'next/navigation'
import { can, ROLE_LABELS } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listBranches } from '@/lib/data/branches'
import { getGrants, listStaff } from '@/lib/data/grants'
import { setStaffDisabledAction } from './actions'
import { CreateStaffForm, ResetPasswordForm } from './PengurusForms'

export const instant = false
export const metadata = { title: 'Akun pengurus — Lit Light' }

const OK: Record<string, string> = {
  nonaktif: 'Akun dinonaktifkan; semua sesinya berakhir.',
  aktif: 'Akun diaktifkan lagi.',
}
const GALAT: Record<string, string> = {
  izin: 'Anda tidak punya izin untuk ini.',
  akun: 'Akun tidak ditemukan.',
  self: 'Akun Anda sendiri tidak bisa dinonaktifkan di sini.',
  last_admin: 'Ini Admin Gereja aktif terakhir. Beri peran itu ke akun lain dulu.',
}

export default async function PengurusPage({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  if (!can({ grants }, 'user.manage', null)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <p>Pengaturan ini hanya untuk Admin Gereja.</p>
        <Link className="underline" href="/admin">
          Kembali ke dasbor
        </Link>
      </main>
    )
  }
  const { galat, ok } = await searchParams
  const [staff, branches] = await Promise.all([listStaff(), listBranches()])
  const branchName = (id: string | null) =>
    id === null ? 'Semua cabang' : (branches.find((b) => b.id === id)?.name ?? 'Cabang lain')

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Akun pengurus</h1>
      <p>
        Buat akun untuk pengurus, reset sandi yang lupa, atau nonaktifkan akun yang tidak lagi
        bertugas. Tidak ada email atau kode lewat WhatsApp: Anda memberikan sandi sementara langsung
        ke orangnya. Peran diatur di{' '}
        <Link className="underline" href="/admin/peran">
          Peran pengurus
        </Link>
        .
      </p>
      {ok && OK[ok] && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[ok]}
        </p>
      )}
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[galat] ?? GALAT.akun}
        </p>
      )}
      <CreateStaffForm />
      <ul className="flex flex-col gap-4">
        {staff.map((m) => (
          <li key={m.userId} className="flex flex-col gap-3 rounded-2xl bg-card p-5">
            <div>
              <p className="font-semibold">
                {m.name}
                {m.userId === session.user.id && ' (Anda)'}
                {m.disabled && (
                  <span className="ml-2 rounded-full bg-red-100 px-3 py-0.5 text-sm font-normal text-red-900">
                    Nonaktif
                  </span>
                )}
                {m.mustChangePassword && (
                  <span className="ml-2 rounded-full bg-accent/20 px-3 py-0.5 text-sm font-normal">
                    Belum ganti sandi sementara
                  </span>
                )}
              </p>
              <p className="text-sm text-muted">
                {m.username ? `Nama pengguna: ${m.username}` : `Masuk dengan email: ${m.email}`}
              </p>
              <p className="text-sm">
                {m.grants.length === 0
                  ? 'Belum memegang peran.'
                  : m.grants
                      .map((g) => `${ROLE_LABELS[g.role]} · ${branchName(g.branchId)}`)
                      .join('; ')}
              </p>
            </div>
            <div className="flex flex-wrap items-start gap-3">
              {!m.disabled && <ResetPasswordForm userId={m.userId} name={m.name} />}
              {(m.userId !== session.user.id || m.disabled) && (
                <form action={setStaffDisabledAction}>
                  <input type="hidden" name="userId" value={m.userId} />
                  <input type="hidden" name="disable" value={m.disabled ? '0' : '1'} />
                  <button
                    type="submit"
                    aria-label={`${m.disabled ? 'Aktifkan' : 'Nonaktifkan'} ${m.name}`}
                    className="min-h-12 rounded-xl border border-primary/40 px-4"
                  >
                    {m.disabled ? 'Aktifkan' : 'Nonaktifkan'}
                  </button>
                </form>
              )}
            </div>
          </li>
        ))}
      </ul>
      <Link className="underline" href="/admin">
        Kembali ke dasbor
      </Link>
    </main>
  )
}
