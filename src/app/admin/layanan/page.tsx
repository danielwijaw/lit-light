import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AdminPage, Badge, EmptyState, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { DataTable } from '@/components/admin/DataTable'
import { ROW_BTN, RowLink } from '@/components/admin/FormParts'
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/ui'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listTypes } from '@/lib/data/services'
import { KIND_LABELS } from '@/lib/services/schema'
import { seedTypesAction, toggleTypeAction } from './actions'
import { GALAT } from './messages'

export const instant = false
export const metadata = { title: 'Jenis layanan' }

export default async function JenisLayanan({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'service_request.manage', branchId)) {
    return (
      <NoAccess title="Jenis layanan">Peran Anda belum diizinkan mengatur jenis layanan.</NoAccess>
    )
  }
  const { galat } = await searchParams
  const types = await listTypes(branchId)

  return (
    <AdminPage
      title="Jenis layanan"
      description="Yang aktif muncul di formulir publik /ajukan."
      actions={
        <>
          <Link href="/admin/pengajuan" className={BTN_SECONDARY}>
            Pengajuan masuk
          </Link>
          <Link href="/admin/layanan/baru" className={BTN_PRIMARY}>
            Tambah jenis layanan
          </Link>
        </>
      }
    >
      <Flash galat={galat} galatMap={GALAT} />
      <Panel title={`Jenis layanan (${types.length})`} flush>
        <DataTable
          caption="Daftar jenis layanan"
          rows={types}
          rowKey={(t) => t.id}
          empty={
            <EmptyState title="Belum ada jenis layanan">
              <form action={seedTypesAction}>
                <button type="submit" className={BTN_SECONDARY}>
                  Tambahkan contoh layanan (baptis, nikah, dll.)
                </button>
              </form>
            </EmptyState>
          }
          columns={[
            { key: 'nama', header: 'Nama', primary: true, cell: (t) => t.name },
            { key: 'jenis', header: 'Setelah selesai', cell: (t) => KIND_LABELS[t.kind] },
            { key: 'hari', header: 'Paling lambat', cell: (t) => `${t.leadDays} hari` },
            {
              key: 'status',
              header: 'Status',
              cell: (t) => (
                <Badge tone={t.active ? 'ok' : 'neutral'}>{t.active ? 'Aktif' : 'Nonaktif'}</Badge>
              ),
            },
            {
              key: 'aksi',
              header: 'Aksi',
              align: 'right',
              cell: (t) => (
                <span className="flex flex-wrap justify-end gap-2">
                  <form action={toggleTypeAction}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="active" value={t.active ? '0' : '1'} />
                    <button type="submit" className={ROW_BTN}>
                      {t.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </form>
                  <RowLink href={`/admin/layanan/${t.id}`}>Sunting</RowLink>
                </span>
              ),
            },
          ]}
        />
      </Panel>
    </AdminPage>
  )
}
