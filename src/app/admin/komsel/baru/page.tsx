import { redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { KomselForm } from '../KomselForm'
import { GALAT } from '../messages'

export const instant = false

export default async function KomselBaru({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'komsel.manage', branchId)) {
    return <NoAccess title="Komsel baru">Peran Anda belum diizinkan mengelola komsel.</NoAccess>
  }
  const q = await searchParams
  return (
    <AdminPage title="Komsel baru" width="narrow" back={{ href: '/admin/komsel', label: 'Komsel' }}>
      <Flash galat={q.galat} galatMap={GALAT} />
      <Panel>
        <KomselForm />
      </Panel>
    </AdminPage>
  )
}
