import { redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { EventForm } from '../EventForm'
import { GALAT } from '../messages'

export const instant = false

export default async function AcaraBaru({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'schedule.manage', branchId)) {
    return <NoAccess title="Acara baru">Peran Anda belum diizinkan mengelola kalender.</NoAccess>
  }
  const q = await searchParams
  return (
    <AdminPage
      title="Acara baru"
      width="narrow"
      back={{ href: '/admin/kalender', label: 'Kalender' }}
    >
      <Flash galat={q.galat} galatMap={GALAT} />
      <Panel>
        <EventForm churchWide={can(user, 'schedule.manage', null)} />
      </Panel>
    </AdminPage>
  )
}
