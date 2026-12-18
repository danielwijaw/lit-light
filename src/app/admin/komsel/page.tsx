import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listKomselForBranch } from '@/lib/data/komsel'
import { DAY_LABELS, KOMSEL_STATUS_LABELS } from '@/lib/komsel/schema'
import { deleteKomselAction } from './actions'
import { KomselForm } from './KomselForm'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false
export const metadata = { title: 'Komsel — Lit Light' }

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengelola komsel.',
  isian: 'Isian belum tepat. Nama, wilayah, hari, dan jam wajib diisi.',
}
const OK: Record<string, string> = {
  dibuat: 'Komsel disimpan.',
  diubah: 'Perubahan tersimpan.',
  dihapus: 'Komsel dihapus.',
}

export default async function KelolaKomsel({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'komsel.manage', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Komsel</h1>
        <p>Peran Anda belum diizinkan mengelola komsel.</p>
      </main>
    )
  }
  const q = await searchParams
  const items = await listKomselForBranch(branchId)
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Komsel</h1>
      {q.ok && OK[q.ok] && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[q.ok]}
        </p>
      )}
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? GALAT.isian}
        </p>
      )}
      <section aria-labelledby="daftar" className="flex flex-col gap-3">
        <h2 id="daftar" className="text-xl font-semibold">
          Komsel di cabang ini ({items.length})
        </h2>
        {items.length === 0 && <p>Belum ada komsel.</p>}
        {items.map((k) => (
          <details key={k.id} className="rounded-2xl bg-card p-4">
            <summary className="min-h-12 cursor-pointer text-lg font-semibold">
              {k.name} — {DAY_LABELS[k.dayOfWeek]}, {k.startTime.replace(':', '.')} · {k.area} (
              {KOMSEL_STATUS_LABELS[k.status]})
            </summary>
            <div className="mt-4 flex flex-col gap-4">
              <KomselForm komsel={k} />
              <form action={deleteKomselAction}>
                <input type="hidden" name="id" value={k.id} />
                <button
                  type="submit"
                  className="min-h-12 rounded-xl border border-red-700 px-6 text-red-800"
                >
                  Hapus komsel ini
                </button>
              </form>
            </div>
          </details>
        ))}
      </section>
      <section aria-labelledby="baru" className="flex flex-col gap-3">
        <h2 id="baru" className="text-xl font-semibold">
          Tambah komsel
        </h2>
        <KomselForm />
      </section>
      <Link className="underline" href="/admin">
        Kembali ke dasbor
      </Link>
    </main>
  )
}
