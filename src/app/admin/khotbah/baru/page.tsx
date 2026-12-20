import { redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { jakartaDate } from '@/lib/weeks/content'
import { GALAT } from '../messages'
import { SermonForm } from '../SermonForm'

export const instant = false

export default async function KhotbahBaru({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'announcement.write', branchId)) {
    return <NoAccess title="Khotbah baru">Peran Anda belum diizinkan mengelola khotbah.</NoAccess>
  }
  const q = await searchParams

  return (
    <AdminPage
      title="Khotbah baru"
      width="narrow"
      back={{ href: '/admin/khotbah', label: 'Khotbah' }}
    >
      <Flash galat={q.galat} galatMap={GALAT} />
      <Panel>
        <SermonForm today={jakartaDate(new Date())} />
      </Panel>
    </AdminPage>
  )
}
