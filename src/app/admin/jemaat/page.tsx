import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isAllBranches, managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listBranches } from '@/lib/data/branches'
import { getGrants } from '@/lib/data/grants'
import { listMembers } from '@/lib/data/members'
import { BRANCH_STATUS_LABELS } from '@/lib/members/schema'
import { BranchBar } from '../BranchBar'
import { MemberSearch } from './MemberSearch'

// Memuat data pribadi jemaat: dirender per permintaan, tanpa cache bersama.
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan melakukan itu.',
  isian: 'Data tidak dapat diproses.',
}
const OK: Record<string, string> = {
  dihapus: 'Data jemaat dihapus permanen.',
  dipindah: 'Jemaat dipindahkan ke cabang tujuan.',
}

export default async function DaftarJemaat({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string; setelah?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'member.read', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Jemaat</h1>
        <p>Peran Anda belum diizinkan melihat data jemaat.</p>
      </main>
    )
  }

  const q = await searchParams
  const after = q.setelah && /^[0-9a-f-]{36}$/i.test(q.setelah) ? q.setelah : undefined
  const { items, next } = await listMembers(branchId, after)

  const branches = isAllBranches(user.grants) ? await listBranches() : []
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Jemaat</h1>
      <BranchBar grants={user.grants} branches={branches} current={branchId} back="/admin/jemaat" />
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      {q.ok && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[q.ok] ?? 'Tersimpan.'}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {can(user, 'member.write', branchId) && (
          <>
            <Link
              className="inline-flex min-h-12 items-center rounded-xl bg-primary px-8 text-on-primary"
              href="/admin/jemaat/baru"
            >
              Tambah jemaat
            </Link>
            <Link
              className="inline-flex min-h-12 items-center rounded-xl border border-primary px-6"
              href="/admin/jemaat/impor"
            >
              Impor CSV
            </Link>
          </>
        )}
        <Link
          className="inline-flex min-h-12 items-center rounded-xl border border-primary px-6"
          href="/admin/jemaat/laporan"
        >
          Laporan
        </Link>
        <Link
          className="inline-flex min-h-12 items-center rounded-xl border border-primary px-6"
          href="/admin/jemaat/arsip"
        >
          Arsip
        </Link>
        {can(user, 'member.export', branchId) && (
          // berkas unduhan (bukan halaman), jadi memakai <a> biasa
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a
            className="inline-flex min-h-12 items-center rounded-xl border border-primary px-6"
            href="/admin/jemaat/ekspor"
          >
            Ekspor CSV
          </a>
        )}
      </div>
      <MemberSearch />
      <section aria-labelledby="daftar" className="flex flex-col gap-3">
        <h2 id="daftar" className="text-xl font-semibold">
          Semua jemaat
        </h2>
        {items.length === 0 ? (
          <p>Belum ada jemaat tercatat di cabang ini.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((m) => (
              <li key={m.id}>
                <Link className="underline" href={`/admin/jemaat/${m.id}`}>
                  {m.fullName}
                </Link>
                {m.householdName && <span> — {m.householdName}</span>}
                {m.branchStatus !== 'tetap' && (
                  <span> ({BRANCH_STATUS_LABELS[m.branchStatus]})</span>
                )}
                {m.lifeStatus === 'meninggal' && <span> (almarhum/ah)</span>}
              </li>
            ))}
          </ul>
        )}
        {next && (
          <Link className="underline" href={`/admin/jemaat?setelah=${next}`}>
            Berikutnya
          </Link>
        )}
      </section>
    </main>
  )
}
