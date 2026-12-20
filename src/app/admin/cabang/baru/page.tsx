import { redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { BranchForm } from '../BranchForm'
import { GALAT } from '../messages'

export const instant = false

export default async function CabangBaru({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  if (!can({ grants }, 'user.manage', null)) {
    return <NoAccess title="Cabang baru">Pengaturan ini hanya untuk Admin Gereja.</NoAccess>
  }
  const { galat } = await searchParams
  return (
    <AdminPage title="Cabang baru" width="narrow" back={{ href: '/admin/cabang', label: 'Cabang' }}>
      <Flash galat={galat} galatMap={GALAT} />
      <Panel>
        <BranchForm />
      </Panel>
    </AdminPage>
  )
}
