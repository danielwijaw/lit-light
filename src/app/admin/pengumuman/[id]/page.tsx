import { notFound, redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getAnnouncement } from '@/lib/data/announcements'
import { getGrants } from '@/lib/data/grants'
import { GALAT } from '../messages'
import { jakartaDate } from '@/lib/weeks/content'
import { deleteAnnouncementAction } from '../actions'
import { AnnouncementForm } from '../AnnouncementForm'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { DANGER_BTN, DangerZone } from '@/components/admin/FormParts'

export const instant = false

const todayWib = () => jakartaDate(new Date())

export default async function SuntingPengumuman({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  const { id } = await params
  const a = /^[0-9a-f-]{36}$/i.test(id) ? await getAnnouncement(id) : null
  if (!a || (a.branchId !== null && a.branchId !== branchId)) notFound()
  if (!can(user, 'announcement.write', a.branchId)) {
    return (
      <NoAccess title="Pengumuman">Peran Anda belum diizinkan mengubah pengumuman ini.</NoAccess>
    )
  }
  const q = await searchParams

  return (
    <AdminPage
      title="Sunting pengumuman"
      width="narrow"
      back={{ href: '/admin/pengumuman', label: 'Pengumuman' }}
    >
      <Flash galat={q.galat} galatMap={GALAT} />
      <Panel>
        <AnnouncementForm announcement={a} today={todayWib()} churchWide={false} />
      </Panel>
      <DangerZone title="Hapus pengumuman" description="Yang dihapus tidak bisa dikembalikan.">
        <form action={deleteAnnouncementAction}>
          <input type="hidden" name="id" value={a.id} />
          <button type="submit" className={DANGER_BTN}>
            Hapus pengumuman
          </button>
        </form>
      </DangerZone>
    </AdminPage>
  )
}
