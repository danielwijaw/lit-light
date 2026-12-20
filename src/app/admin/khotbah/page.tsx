import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listSermons } from '@/lib/data/sermons'
import { STATUS_LABELS } from '@/lib/sermons/schema'
import { AdminPage, Badge, EmptyState, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { RowLink } from '@/components/admin/FormParts'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { DataTable } from '@/components/admin/DataTable'
import { BTN_PRIMARY } from '@/components/ui'
import { GALAT } from './messages'
import { paginate } from '@/lib/pagination'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

const OK: Record<string, string> = {
  dibuat: 'Khotbah disimpan.',
  diubah: 'Perubahan tersimpan.',
  dihapus: 'Khotbah dihapus.',
}

export default async function KelolaKhotbah({
  searchParams,
}: {
  searchParams: Promise<{ hal?: string; ok?: string; galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'announcement.write', branchId)) {
    return <NoAccess title="Khotbah">Peran Anda belum diizinkan mengelola khotbah.</NoAccess>
  }

  const q = await searchParams
  const items = await listSermons(branchId)

  const paged = paginate(items, q.hal)
  return (
    <AdminPage
      title="Arsip khotbah"
      description="Rekaman dan ringkasan khotbah yang tampil di halaman Khotbah situs."
      actions={
        <Link href="/admin/khotbah/baru" className={BTN_PRIMARY}>
          Khotbah baru
        </Link>
      }
    >
      <Flash ok={q.ok} galat={q.galat} okMap={OK} galatMap={GALAT} />
      <Panel title="Semua khotbah" id="daftar" flush>
        <DataTable
          caption="Daftar khotbah"
          rows={paged.rows}
          rowKey={(s) => s.id}
          empty={<EmptyState title="Belum ada khotbah" />}
          columns={[
            { key: 'judul', header: 'Judul', primary: true, cell: (s) => s.title },
            { key: 'tgl', header: 'Tanggal', width: 'w-36', cell: (s) => s.preachedOn },
            { key: 'pembicara', header: 'Pembicara', cell: (s) => s.preacher || '—' },
            {
              key: 'status',
              header: 'Status',
              width: 'w-32',
              cell: (s) => (
                <Badge tone={s.status === 'terbit' ? 'ok' : 'neutral'}>
                  {STATUS_LABELS[s.status]}
                </Badge>
              ),
            },
            {
              key: 'aksi',
              header: 'Aksi',
              align: 'right',
              width: 'w-28',
              cell: (s) => <RowLink href={`/admin/khotbah/${s.id}`}>Sunting</RowLink>,
            },
          ]}
        />
        <AdminPagination
          paged={paged}
          href={(p) => (p === 1 ? '/admin/khotbah' : `/admin/khotbah?hal=${p}`)}
          noun="khotbah"
        />
      </Panel>
    </AdminPage>
  )
}
