import { notFound, redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listBranchDetails } from '@/lib/data/branches'
import { BranchForm } from '../BranchForm'
import { GALAT } from '../messages'

export const instant = false

export default async function SuntingCabang({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  if (!can({ grants }, 'user.manage', null)) {
    return <NoAccess title="Sunting cabang">Pengaturan ini hanya untuk Admin Gereja.</NoAccess>
  }
  const { id } = await params
  const branch = (await listBranchDetails()).find((b) => b.id === id)
  if (!branch) notFound()
  const { galat } = await searchParams
  return (
    <AdminPage title={branch.name} width="narrow" back={{ href: '/admin/cabang', label: 'Cabang' }}>
      <Flash galat={galat} galatMap={GALAT} />
      <Panel>
        <BranchForm branch={branch} />
      </Panel>
    </AdminPage>
  )
}
