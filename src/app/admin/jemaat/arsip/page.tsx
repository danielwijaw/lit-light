import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isAllBranches, managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listBranches } from '@/lib/data/branches'
import { getGrants } from '@/lib/data/grants'
import { listArchived } from '@/lib/data/members'
import { ARCHIVE_REASON_LABELS } from '@/lib/members/schema'
import { BranchBar } from '../../BranchBar'

// Memuat data pribadi jemaat: dirender per permintaan, tanpa cache bersama.
export const instant = false

export default async function ArsipJemaat() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'member.read', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Arsip jemaat</h1>
        <p>Peran Anda belum diizinkan melihat data jemaat.</p>
      </main>
    )
  }
  const items = await listArchived(branchId)
  const branches = isAllBranches(user.grants) ? await listBranches() : []
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <Link className="underline" href="/admin/jemaat">
        Kembali ke daftar
      </Link>
      <h1 className="text-2xl font-semibold text-primary">Arsip jemaat</h1>
      <BranchBar
        grants={user.grants}
        branches={branches}
        current={branchId}
        back="/admin/jemaat/arsip"
      />
      {items.length === 0 ? (
        <p>Belum ada jemaat yang diarsipkan.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((m) => (
            <li key={m.id}>
              <Link className="underline" href={`/admin/jemaat/${m.id}#arsip`}>
                {m.fullName}
              </Link>
              <span>
                {' '}
                — {ARCHIVE_REASON_LABELS[m.reason]}, {m.on}
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
