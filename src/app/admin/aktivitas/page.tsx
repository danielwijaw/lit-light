import { redirect } from 'next/navigation'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { AdminPage, Badge, EmptyState, NoAccess, Panel } from '@/components/admin/AdminPage'
import { DataTable } from '@/components/admin/DataTable'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { countAudit, listAudit } from '@/lib/data/audit'
import { listBranches } from '@/lib/data/branches'
import { getGrants, listStaff } from '@/lib/data/grants'

export const instant = false
export const metadata = { title: 'Log aktivitas' }

const PER_PAGE = 20
const WAKTU = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export default async function LogAktivitas({
  searchParams,
}: {
  searchParams: Promise<{ hal?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  if (!can({ grants }, 'audit.read', null)) {
    return <NoAccess title="Log aktivitas">Riwayat aktivitas hanya untuk Admin Gereja.</NoAccess>
  }
  const { hal } = await searchParams
  const count = await countAudit()
  const pages = Math.max(1, Math.ceil(count / PER_PAGE))
  const n = Number.parseInt(hal ?? '', 10)
  const page = Number.isFinite(n) ? Math.min(Math.max(n, 1), pages) : 1
  const from = (page - 1) * PER_PAGE
  const [rows, staff, branches] = await Promise.all([
    listAudit(PER_PAGE, from),
    listStaff(),
    listBranches(),
  ])
  const actor = (id: string | null) =>
    id === null ? 'Sistem / tamu' : (staff.find((s) => s.userId === id)?.name ?? 'Akun lain')
  const branch = (id: string | null) =>
    id === null ? 'Semua' : (branches.find((b) => b.id === id)?.name ?? 'Cabang lain')
  const paged = {
    page,
    pages,
    count,
    from: count === 0 ? 0 : from + 1,
    to: Math.min(from + PER_PAGE, count),
    perPage: PER_PAGE,
  }

  return (
    <AdminPage
      title="Log aktivitas"
      description="Jejak perubahan data penting: siapa melakukan apa dan kapan. Tidak memuat data pribadi jemaat."
    >
      <Panel flush>
        <DataTable
          caption="Log aktivitas"
          rows={rows}
          rowKey={(a) => `${a.at}-${a.action}-${a.targetId ?? ''}-${a.actorUserId ?? ''}`}
          empty={<EmptyState title="Belum ada aktivitas tercatat" />}
          columns={[
            {
              key: 'at',
              header: 'Waktu',
              primary: true,
              cell: (a) => `${WAKTU.format(new Date(a.at))} WIB`,
            },
            { key: 'actor', header: 'Pelaku', cell: (a) => actor(a.actorUserId) },
            { key: 'action', header: 'Aksi', cell: (a) => <Badge>{a.action}</Badge> },
            { key: 'target', header: 'Sasaran', cell: (a) => a.targetType ?? '—' },
            { key: 'branch', header: 'Cabang', cell: (a) => branch(a.branchId) },
          ]}
        />
        <AdminPagination
          paged={paged}
          href={(p) => (p === 1 ? '/admin/aktivitas' : `/admin/aktivitas?hal=${p}`)}
          noun="aktivitas"
        />
      </Panel>
    </AdminPage>
  )
}
