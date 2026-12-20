import { redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { jakartaDate } from '@/lib/weeks/content'
import { GALAT } from '../messages'
import { AnnouncementForm } from '../AnnouncementForm'

export const instant = false

export default async function PengumumanBaru({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'announcement.write', branchId)) {
    return (
      <NoAccess title="Pengumuman baru">Peran Anda belum diizinkan mengelola pengumuman.</NoAccess>
    )
  }
  const q = await searchParams

  return (
    <AdminPage
      title="Pengumuman baru"
      width="narrow"
      back={{ href: '/admin/pengumuman', label: 'Pengumuman' }}
    >
      <Flash galat={q.galat} galatMap={GALAT} />
      <Panel>
        <AnnouncementForm
          today={jakartaDate(new Date())}
          churchWide={can(user, 'announcement.write', null)}
        />
      </Panel>
    </AdminPage>
  )
}
