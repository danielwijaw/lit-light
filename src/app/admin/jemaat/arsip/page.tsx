import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listArchived } from '@/lib/data/members'
import { ARCHIVE_REASON_LABELS } from '@/lib/members/schema'
import { AdminPage, EmptyState, NoAccess, Panel } from '@/components/admin/AdminPage'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { DataTable } from '@/components/admin/DataTable'
import { paginate } from '@/lib/pagination'

// Memuat data pribadi jemaat: dirender per permintaan, tanpa cache bersama.
export const instant = false

export default async function ArsipJemaat({
  searchParams,
}: {
  searchParams: Promise<{ hal?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'member.read', branchId)) {
    return <NoAccess title="Arsip jemaat">Peran Anda belum diizinkan melihat data jemaat.</NoAccess>
  }
  const items = await listArchived(branchId)
  const paged = paginate(items, (await searchParams).hal)
  return (
    <AdminPage
      title="Arsip jemaat"

      back={{ href: '/admin/jemaat', label: 'Kembali ke daftar' }}
    >
      <Panel title="Jemaat yang diarsipkan" id="arsip" flush>
        <DataTable
          caption="Arsip jemaat"
          rows={paged.rows}
          rowKey={(m) => m.id}
          empty={<EmptyState title="Belum ada jemaat yang diarsipkan" />}
          columns={[
            {
              key: 'nama',
              header: 'Nama',
              primary: true,
              cell: (m) => (
                <Link
                  className="text-primary underline underline-offset-4"
                  href={`/admin/jemaat/${m.id}#arsip`}
                >
                  {m.fullName}
                </Link>
              ),
            },
            { key: 'alasan', header: 'Alasan', cell: (m) => ARCHIVE_REASON_LABELS[m.reason] },
            { key: 'tgl', header: 'Tanggal', cell: (m) => m.on },
          ]}
        />
        <AdminPagination
          paged={paged}
          href={(n) => (n === 1 ? '/admin/jemaat/arsip' : `/admin/jemaat/arsip?hal=${n}`)}
          noun="jemaat"
        />
      </Panel>
    </AdminPage>
  )
}
