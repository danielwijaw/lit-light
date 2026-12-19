import Link from 'next/link'
import { redirect } from 'next/navigation'
import { can, ROLES, ROLE_LABELS } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listBranches } from '@/lib/data/branches'
import { getGrants, listStaff } from '@/lib/data/grants'
import { grantRoleAction, revokeRoleAction } from './actions'

export const instant = false
export const metadata = { title: 'Peran pengurus — Lit Light' }

const OK: Record<string, string> = { diberi: 'Peran diberikan.', dicabut: 'Peran dicabut.' }
const GALAT: Record<string, string> = {
  izin: 'Anda tidak punya izin untuk ini.',
  isian: 'Pilihan belum valid. Admin Gereja tanpa cabang; peran lain wajib memilih cabang.',
  sudah: 'Orang ini sudah memegang peran itu.',
  akun: 'Akun tidak ditemukan.',
  diri: 'Peran Admin Gereja milik Anda sendiri tidak bisa dicabut di sini. Minta Admin Gereja lain.',
  terakhir: 'Ini Admin Gereja terakhir. Beri peran itu ke orang lain dulu.',
}

export default async function PeranPage({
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
  const field = 'min-h-12 rounded-xl border border-primary/40 bg-white px-4'

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Peran pengurus</h1>
      <p>
        Atur siapa memegang peran apa. Admin Gereja berlaku untuk semua cabang; peran lain untuk
        satu cabang. Setiap perubahan tercatat di jejak audit. Akun baru dibuat di{' '}
        <Link className="underline" href="/admin/pengurus">
          Akun pengurus
        </Link>
        ; setelah itu beri perannya di sini.
      </p>
      {ok && OK[ok] && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[ok]}
        </p>
      )}
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[galat] ?? GALAT.isian}
        </p>
      )}
      <ul className="flex flex-col gap-4">
        {staff.map((m) => (
          <li key={m.userId} className="flex flex-col gap-3 rounded-2xl bg-card p-5">
            <div>
              <p className="font-semibold">
                {m.name}
                {m.userId === session.user.id && ' (Anda)'}
              </p>
              <p className="text-sm text-muted">
                {m.username ?? m.email}
                {m.disabled && ' · Nonaktif'}
              </p>
            </div>
            {m.grants.length === 0 ? (
              <p className="text-sm">Belum memegang peran.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {m.grants.map((g) => (
                  <li key={`${g.role}:${g.branchId}`} className="flex items-center gap-3">
                    <span className="flex-1">
                      {ROLE_LABELS[g.role]} · {branchName(g.branchId)}
                    </span>
                    <form action={revokeRoleAction}>
                      <input type="hidden" name="userId" value={m.userId} />
                      <input type="hidden" name="role" value={g.role} />
                      <input type="hidden" name="branchId" value={g.branchId ?? ''} />
                      <button
                        type="submit"
                        aria-label={`Cabut ${ROLE_LABELS[g.role]} dari ${m.name}`}
                        className="min-h-12 rounded-xl border border-primary/40 px-4"
                      >
                        Cabut
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <form action={grantRoleAction} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="userId" value={m.userId} />
              <label className="flex flex-col gap-1 text-sm">
                Peran
                <select name="role" className={field} defaultValue="secretary">
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Cabang
                <select name="branchId" className={field} defaultValue={branches[0]?.id ?? ''}>
                  <option value="">Semua cabang (Admin Gereja)</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                aria-label={`Beri peran kepada ${m.name}`}
                className="min-h-12 rounded-xl bg-primary px-6 font-semibold text-white"
              >
                Beri peran
              </button>
            </form>
          </li>
        ))}
      </ul>
      <Link className="underline" href="/admin">
        Kembali ke dasbor
      </Link>
    </main>
  )
}
