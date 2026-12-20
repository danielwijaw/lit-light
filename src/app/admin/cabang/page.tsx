import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AdminPage, Badge, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { DataTable } from '@/components/admin/DataTable'
import { RowLink } from '@/components/admin/FormParts'
import { BTN_PRIMARY } from '@/components/ui'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listBranchDetails } from '@/lib/data/branches'
import { getGrants } from '@/lib/data/grants'
import { GALAT, OK } from './messages'

export const instant = false
export const metadata = { title: 'Cabang' }

export default async function CabangPage({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  const { galat, ok } = await searchParams
  if (!can({ grants }, 'user.manage', null)) {
    return <NoAccess title="Cabang">Pengaturan ini hanya untuk Admin Gereja.</NoAccess>
  }
  const branches = await listBranchDetails()
  return (
    <AdminPage
      title="Cabang"
      description="Cabang pertama adalah cabang utama (tampil di beranda). Cabang lain tampil di footer situs sebagai “Cabang lain” dengan tautan ke Google Maps."
      actions={
        <Link href="/admin/cabang/baru" className={BTN_PRIMARY}>
          Tambah cabang
        </Link>
      }
    >
      <Flash
        ok={ok && OK[ok] ? ok : ok ? '1' : undefined}
        galat={galat}
        okMap={OK}
        galatMap={GALAT}
      />
      <Panel title={`Cabang (${branches.length})`} flush>
        <DataTable
          caption="Daftar cabang"
          rows={branches}
          rowKey={(b) => b.id}
          columns={[
            {
              key: 'nama',
              header: 'Nama',
              primary: true,
              cell: (b) => (
                <span className="flex flex-wrap items-center gap-2">
                  {b.name}
                  {b.id === branches[0]?.id && <Badge tone="ok">Cabang utama</Badge>}
                </span>
              ),
            },
            { key: 'alamat', header: 'Alamat', cell: (b) => b.address || '—' },
            {
              key: 'peta',
              header: 'Peta',
              cell: (b) => (b.mapsUrl ? 'Tautan khusus' : 'Otomatis dari alamat'),
            },
            {
              key: 'aksi',
              header: 'Aksi',
              align: 'right',
              cell: (b) => <RowLink href={`/admin/cabang/${b.id}`}>Sunting</RowLink>,
            },
          ]}
        />
      </Panel>
    </AdminPage>
  )
}
