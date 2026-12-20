import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listPages } from '@/lib/data/pages'
import { GALAT } from './messages'
import { AdminPage, Badge, EmptyState, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { RowLink } from '@/components/admin/FormParts'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { DataTable } from '@/components/admin/DataTable'
import { BTN_PRIMARY } from '@/components/ui'
import { paginate } from '@/lib/pagination'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

export default async function DaftarHalaman({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; galat?: string; hal?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'page.edit', branchId)) {
    return <NoAccess title="Halaman">Peran Anda belum diizinkan mengelola halaman.</NoAccess>
  }

  const q = await searchParams
  const pages = await listPages(branchId)
  const paged = paginate(pages, q.hal)

  return (
    <AdminPage
      title="Halaman tambahan"
      actions={
        <Link href="/admin/halaman/baru" className={BTN_PRIMARY}>
          Halaman baru
        </Link>
      }
    >
      <Flash
        ok={q.ok === 'dihapus' ? q.ok : undefined}
        galat={q.galat}
        okMap={{ dihapus: 'Halaman dihapus.' }}
        galatMap={GALAT}
      />

      <Panel title="Semua halaman" id="daftar" flush>
        <DataTable
          caption="Daftar halaman tambahan"
          rows={paged.rows}
          rowKey={(p) => p.id}
          empty={<EmptyState title="Belum ada halaman">Mulai dari template di bawah.</EmptyState>}
          columns={[
            { key: 'judul', header: 'Judul', primary: true, cell: (p) => p.title },
            { key: 'alamat', header: 'Alamat', cell: (p) => `/${p.slug}` },
            {
              key: 'status',
              header: 'Status',
              cell: (p) => (
                <span className="flex flex-wrap gap-1.5">
                  <Badge tone={p.publishedAt ? 'ok' : 'neutral'}>
                    {p.publishedAt ? 'Terbit' : 'Draf'}
                  </Badge>
                  {p.showInMenu && <Badge>Di menu</Badge>}
                  {p.branchId === null && <Badge>Seluruh gereja</Badge>}
                </span>
              ),
            },
            {
              key: 'aksi',
              header: 'Aksi',
              align: 'right',
              cell: (p) => <RowLink href={`/admin/halaman/${p.id}`}>Sunting</RowLink>,
            },
          ]}
        />
        <AdminPagination
          paged={paged}
          href={(n) => (n === 1 ? '/admin/halaman' : `/admin/halaman?hal=${n}`)}
          noun="halaman"
        />
      </Panel>
    </AdminPage>
  )
}
