import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listSermons } from '@/lib/data/sermons'
import { STATUS_LABELS } from '@/lib/sermons/schema'
import { jakartaDate } from '@/lib/weeks/content'
import { SermonForm } from './SermonForm'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengelola khotbah.',
  isian: 'Isian belum tepat. Judul wajib diisi, tanggal harus nyata, dan tautan video harus https.',
}
const OK: Record<string, string> = {
  dibuat: 'Khotbah disimpan.',
  diubah: 'Perubahan tersimpan.',
  dihapus: 'Khotbah dihapus.',
}

export default async function KelolaKhotbah({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'announcement.write', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Khotbah</h1>
        <p>Peran Anda belum diizinkan mengelola khotbah.</p>
      </main>
    )
  }

  const q = await searchParams
  const items = await listSermons(branchId)

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Arsip khotbah</h1>
      {q.ok && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[q.ok] ?? 'Tersimpan.'}
        </p>
      )}
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {items.length === 0 && <li>Belum ada khotbah.</li>}
        {items.map((s) => (
          <li key={s.id} className="flex flex-col gap-1 rounded-2xl bg-card p-4">
            <p className="text-lg font-semibold">{s.title}</p>
            <p>
              {s.preachedOn} · {STATUS_LABELS[s.status]}
              {s.preacher && ` · ${s.preacher}`}
            </p>
            <Link
              href={`/admin/khotbah/${s.id}`}
              className="inline-flex min-h-12 items-center self-start underline"
            >
              Sunting
            </Link>
          </li>
        ))}
      </ul>
      <section
        aria-labelledby="baru"
        className="flex flex-col gap-4 rounded-2xl border border-primary/30 p-4"
      >
        <h2 id="baru" className="text-xl font-semibold">
          Khotbah baru
        </h2>
        <SermonForm today={jakartaDate(new Date())} />
      </section>
    </main>
  )
}
