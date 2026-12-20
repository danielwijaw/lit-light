import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listDevotionals } from '@/lib/data/devotionals'
import { getGrants } from '@/lib/data/grants'
import { GALAT_LABELS, isScheduled, STATUS_LABELS } from '@/lib/devotionals/schema'
import { jakartaDate } from '@/lib/weeks/content'
import { AdminPage, Badge, EmptyState, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { RowLink } from '@/components/admin/FormParts'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { DataTable } from '@/components/admin/DataTable'
import { BTN_PRIMARY } from '@/components/ui'
import { paginate } from '@/lib/pagination'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

const OK: Record<string, string> = {
  dibuat: 'Renungan disimpan.',
  diubah: 'Perubahan tersimpan.',
  dihapus: 'Renungan dihapus.',
}
const todayWib = () => jakartaDate(new Date())

export default async function KelolaRenungan({
  searchParams,
}: {
  searchParams: Promise<{ hal?: string; ok?: string; galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'announcement.write', branchId)) {
    return <NoAccess title="Renungan">Peran Anda belum diizinkan mengelola renungan.</NoAccess>
  }

  const q = await searchParams
  const today = todayWib()
  const items = await listDevotionals(branchId)

  const paged = paginate(items, q.hal)
  return (
    <AdminPage
      title="Renungan"
      description="Satu renungan untuk setiap hari; tampil di beranda dan halaman Renungan."
      actions={
        <Link href="/admin/renungan/baru" className={BTN_PRIMARY}>
          Renungan baru
        </Link>
      }
    >
      <Flash ok={q.ok} galat={q.galat} okMap={OK} galatMap={GALAT_LABELS} />
      <Panel title="Semua renungan" id="daftar" flush>
        <DataTable
          caption="Daftar renungan"
          rows={paged.rows}
          rowKey={(d) => d.id}
          empty={<EmptyState title="Belum ada renungan" />}
          columns={[
            {
              key: 'judul',
              header: 'Judul',
              primary: true,
              cell: (d) => (
                <>
                  {d.title}
                  {d.branchId === null && (
                    <span className="ml-2 text-px13 text-muted">seluruh gereja</span>
                  )}
                </>
              ),
            },
            { key: 'tgl', header: 'Tanggal terbit', width: 'w-40', cell: (d) => d.publishOn },
            {
              key: 'status',
              header: 'Status',
              width: 'w-36',
              cell: (d) =>
                isScheduled(d, today) ? (
                  <Badge tone="warn">Terjadwal</Badge>
                ) : (
                  <Badge tone={d.status === 'terbit' ? 'ok' : 'neutral'}>
                    {STATUS_LABELS[d.status]}
                  </Badge>
                ),
            },
            {
              key: 'aksi',
              header: 'Aksi',
              align: 'right',
              width: 'w-28',
              cell: (d) => <RowLink href={`/admin/renungan/${d.id}`}>Sunting</RowLink>,
            },
          ]}
        />
        <AdminPagination
          paged={paged}
          href={(p) => (p === 1 ? '/admin/renungan' : `/admin/renungan?hal=${p}`)}
          noun="renungan"
        />
      </Panel>
    </AdminPage>
  )
}
