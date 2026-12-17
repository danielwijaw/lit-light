import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getFamily } from '@/lib/data/family'
import { getGrants } from '@/lib/data/grants'
import { getMember } from '@/lib/data/members'
import { treeRows } from '@/lib/members/tree'

// Memuat data pribadi jemaat: dirender per permintaan, tanpa cache bersama.
export const instant = false

export default async function PohonKeluarga({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'member.read', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Pohon keluarga</h1>
        <p>Peran Anda belum diizinkan melihat data jemaat.</p>
      </main>
    )
  }
  const { id } = await params
  const member = /^[0-9a-f-]{36}$/i.test(id) ? await getMember(branchId, id) : null
  if (!member) notFound()
  const rows = treeRows(member, await getFamily(branchId, member.id))

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-12">
      <Link className="underline" href={`/admin/jemaat/${member.id}`}>
        Kembali ke data {member.fullName}
      </Link>
      <h1 className="text-2xl font-semibold text-primary">Pohon keluarga {member.fullName}</h1>
      <p>
        Tiga generasi di sekitar jemaat ini, dari kakek-nenek sampai cucu. Hanya kerabat yang
        terdaftar di cabang ini yang tampil.
      </p>
      {rows.length === 1 && (
        <p>Belum ada keluarga yang ditautkan. Tautkan di halaman data jemaat.</p>
      )}
      <ol className="flex flex-col gap-6">
        {rows.map((r) => (
          <li key={r.key} aria-labelledby={`g-${r.key}`} className="flex flex-col gap-2">
            <h2 id={`g-${r.key}`} className="text-sm font-semibold uppercase tracking-wide">
              {r.label}
            </h2>
            <ul className="flex flex-wrap gap-3">
              {r.people.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/admin/jemaat/${p.id}`}
                    aria-current={p.self ? 'page' : undefined}
                    className={`flex min-h-12 min-w-36 flex-col justify-center rounded-xl border px-4 py-2 ${
                      p.self
                        ? 'border-2 border-primary bg-accent/20 font-semibold'
                        : 'border-primary/40'
                    }`}
                  >
                    <span>{p.name}</span>
                    {p.note && <span className="text-sm">{p.note}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </main>
  )
}
