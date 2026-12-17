import Link from 'next/link'
import { redirect } from 'next/navigation'
import { TEMPLATE_IDS, TEMPLATES } from '@/blocks/templates'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listPages } from '@/lib/data/pages'
import { createPageAction } from './actions'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan melakukan itu.',
  isian: 'Isian belum tepat. Judul wajib diisi.',
  alamat:
    'Alamat halaman sudah dipakai atau tidak boleh dipakai. Gunakan huruf kecil, angka, dan tanda hubung.',
}
const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

export default async function DaftarHalaman({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'page.edit', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Halaman</h1>
        <p>Peran Anda belum diizinkan mengelola halaman.</p>
      </main>
    )
  }

  const q = await searchParams
  const pages = await listPages(branchId)
  const churchWide = can(user, 'page.edit', null)

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Halaman tambahan</h1>
      {q.ok === 'dihapus' && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          Halaman dihapus.
        </p>
      )}
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {pages.length === 0 && <li>Belum ada halaman. Mulai dari template di bawah.</li>}
        {pages.map((p) => (
          <li key={p.id} className="flex flex-col gap-1 rounded-2xl bg-card p-4">
            <p className="text-lg font-semibold">{p.title}</p>
            <p>
              /{p.slug} · {p.publishedAt ? 'Terbit' : 'Draf'}
              {p.showInMenu ? ' · di menu' : ''}
              {p.branchId === null ? ' · seluruh gereja' : ''}
            </p>
            <Link
              href={`/admin/halaman/${p.id}`}
              className="inline-flex min-h-12 items-center self-start underline"
            >
              Sunting
            </Link>
          </li>
        ))}
      </ul>

      <form
        action={createPageAction}
        className="flex flex-col gap-4 rounded-2xl border border-primary/30 p-4"
      >
        <h2 className="text-xl font-semibold">Halaman baru</h2>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Mulai dari</span>
          <select name="template" defaultValue="tentang" className={input}>
            {TEMPLATE_IDS.map((id) => (
              <option key={id} value={id}>
                {TEMPLATES[id].label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Judul</span>
          <input name="title" required maxLength={100} className={input} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Alamat halaman (opsional, mis. tentang-kami)</span>
          <input name="slug" maxLength={40} className={input} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Berlaku untuk</span>
          <select name="scope" defaultValue="branch" className={input}>
            <option value="branch">Cabang saya</option>
            {churchWide && <option value="church">Seluruh gereja</option>}
          </select>
        </label>
        <button
          type="submit"
          className="min-h-12 self-start rounded-xl bg-primary px-6 text-on-primary"
        >
          Buat halaman
        </button>
      </form>
    </main>
  )
}
