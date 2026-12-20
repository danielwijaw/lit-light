import { redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { GALAT } from '../messages'
import { TypeForm } from '../TypeForm'

export const instant = false

export default async function LayananBaru({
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
      <NoAccess title="Jenis layanan baru">
        Peran Anda belum diizinkan mengatur jenis layanan.
      </NoAccess>
    )
  }
  const { galat } = await searchParams
  return (
    <AdminPage
      title="Jenis layanan baru"
      width="narrow"
      back={{ href: '/admin/layanan', label: 'Jenis layanan' }}
    >
      <Flash galat={galat} galatMap={GALAT} />
      <Panel>
        <TypeForm />
      </Panel>
    </AdminPage>
  )
}
