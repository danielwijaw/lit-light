import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listKomselForBranch } from '@/lib/data/komsel'
import { DAY_LABELS, KOMSEL_STATUS_LABELS } from '@/lib/komsel/schema'
import { GALAT } from './messages'
import Link from 'next/link'
import { AdminPage, Badge, EmptyState, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { DataTable } from '@/components/admin/DataTable'
import { RowLink } from '@/components/admin/FormParts'
import { paginate } from '@/lib/pagination'
import { BTN_PRIMARY } from '@/components/ui'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false
export const metadata = { title: 'Komsel' }

const OK: Record<string, string> = {
  dibuat: 'Komsel disimpan.',
  diubah: 'Perubahan tersimpan.',
  dihapus: 'Komsel dihapus.',
}

export default async function KelolaKomsel({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; galat?: string; hal?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'komsel.manage', branchId)) {
    return <NoAccess title="Komsel">Peran Anda belum diizinkan mengelola komsel.</NoAccess>
  }
  const q = await searchParams
  const items = await listKomselForBranch(branchId)
  const paged = paginate(items, q.hal)
  return (
    <AdminPage
      title="Komsel"
      actions={
        <Link href="/admin/komsel/baru" className={BTN_PRIMARY}>
          Tambah komsel
        </Link>
      }
    >
      <Flash
        ok={q.ok && OK[q.ok] ? q.ok : undefined}
        galat={q.galat && (GALAT[q.galat] ? q.galat : 'isian')}
        galatMap={GALAT}
        okMap={OK}
      />
      <Panel title={`Komsel di cabang ini (${items.length})`} id="daftar" flush>
        <DataTable
          caption="Daftar komsel"
          rows={paged.rows}
          rowKey={(k) => k.id}
          empty={<EmptyState title="Belum ada komsel" />}
          columns={[
            { key: 'nama', header: 'Nama', primary: true, cell: (k) => k.name },
            {
              key: 'jadwal',
              header: 'Jadwal',
              cell: (k) => `${DAY_LABELS[k.dayOfWeek]}, ${k.startTime.replace(':', '.')}`,
            },
            { key: 'wilayah', header: 'Wilayah', cell: (k) => k.area },
            {
              key: 'status',
              header: 'Status',
              cell: (k) => (
                <Badge tone={k.status === 'aktif' ? 'ok' : 'neutral'}>
                  {KOMSEL_STATUS_LABELS[k.status]}
                </Badge>
              ),
            },
            {
              key: 'aksi',
              header: 'Aksi',
              align: 'right',
              cell: (k) => <RowLink href={`/admin/komsel/${k.id}`}>Sunting</RowLink>,
            },
          ]}
        />
        <AdminPagination
          paged={paged}
          href={(n) => (n === 1 ? '/admin/komsel' : `/admin/komsel?hal=${n}`)}
          noun="komsel"
        />
      </Panel>
    </AdminPage>
  )
}
