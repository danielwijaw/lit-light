import { notFound, redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getSermon } from '@/lib/data/sermons'
import { GALAT } from '../messages'
import { jakartaDate } from '@/lib/weeks/content'
import { deleteSermonAction } from '../actions'
import { SermonForm } from '../SermonForm'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { DANGER_BTN, DangerZone } from '@/components/admin/FormParts'

export const instant = false

export default async function SuntingKhotbah({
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
  const s = /^[0-9a-f-]{36}$/i.test(id) ? await getSermon(id) : null
  if (!s || s.branchId !== branchId) notFound()
  if (!can(user, 'announcement.write', s.branchId)) {
    return <NoAccess title="Khotbah">Peran Anda belum diizinkan mengubah khotbah ini.</NoAccess>
  }
  const q = await searchParams

  return (
    <AdminPage
      title="Sunting khotbah"
      width="narrow"
      back={{ href: '/admin/khotbah', label: 'Khotbah' }}
    >
      <Flash galat={q.galat} galatMap={GALAT} />
      <Panel>
        <SermonForm sermon={s} today={jakartaDate(new Date())} />
      </Panel>
      <DangerZone title="Hapus khotbah" description="Yang dihapus tidak bisa dikembalikan.">
        <form action={deleteSermonAction}>
          <input type="hidden" name="id" value={s.id} />
          <button type="submit" className={DANGER_BTN}>
            Hapus khotbah
          </button>
        </form>
      </DangerZone>
    </AdminPage>
  )
}
