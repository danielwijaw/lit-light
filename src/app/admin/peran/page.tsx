import { RowLink } from '@/components/admin/FormParts'
import { LINK_INLINE } from '@/components/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { can, ROLE_LABELS } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants, listStaff } from '@/lib/data/grants'
import { listBranches } from '@/lib/data/branches'
import { AdminPage, Badge, EmptyState, NoAccess, Notice, Panel } from '@/components/admin/AdminPage'
import { DataTable } from '@/components/admin/DataTable'
import { branchLabel, GALAT, OK } from './messages'

export const instant = false
export const metadata = { title: 'Peran pengurus' }

export default async function PeranPage({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  if (!can({ grants }, 'user.manage', null)) {
    return <NoAccess title="Peran pengurus">Pengaturan ini hanya untuk Admin Gereja.</NoAccess>
  }
  const { galat, ok } = await searchParams
  const [staff, branches] = await Promise.all([listStaff(), listBranches()])

  return (
    <AdminPage
      title="Peran pengurus"
      description={
        <>
          Atur siapa memegang peran apa. Admin Gereja berlaku untuk semua cabang; peran lain untuk
          satu cabang. Akun baru dibuat di{' '}
          <Link className={LINK_INLINE} href="/admin/pengurus">
            Akun pengurus
          </Link>
          .
        </>
      }
    >
      {ok && OK[ok] && <Notice kind="ok">{OK[ok]}</Notice>}
      {galat && <Notice kind="error">{GALAT[galat] ?? GALAT.isian}</Notice>}
      <Panel flush>
        <DataTable
          caption="Pengurus dan perannya"
          rows={staff}
          rowKey={(m) => m.userId}
          empty={<EmptyState title="Belum ada akun pengurus" />}
          columns={[
            {
              key: 'name',
              header: 'Pengurus',
              primary: true,
              cell: (m) => (
                <>
                  {m.name}
                  {m.userId === session.user.id && ' (Anda)'}
                  <span className="block text-px14 font-normal text-muted">
                    {m.username ?? m.email}
                  </span>
                </>
              ),
            },
            {
              key: 'roles',
              header: 'Peran',
              cell: (m) =>
                m.grants.length === 0 ? (
                  <span className="text-muted">Belum memegang peran</span>
                ) : (
                  <span className="flex flex-wrap justify-end gap-1.5 md:justify-start">
                    {m.grants.map((g) => (
                      <Badge key={`${g.role}:${g.branchId}`}>
                        {ROLE_LABELS[g.role]} · {branchLabel(branches, g.branchId)}
                      </Badge>
                    ))}
                  </span>
                ),
            },
            {
              key: 'status',
              header: 'Status',
              cell: (m) =>
                m.disabled ? <Badge tone="warn">Nonaktif</Badge> : <Badge tone="ok">Aktif</Badge>,
            },
            {
              key: 'act',
              header: '',
              align: 'right',
              cell: (m) => <RowLink href={`/admin/peran/${m.userId}`}>Atur peran</RowLink>,
            },
          ]}
        />
      </Panel>
    </AdminPage>
  )
}
