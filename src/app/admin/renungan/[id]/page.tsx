import { notFound, redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getDevotional } from '@/lib/data/devotionals'
import { getGrants } from '@/lib/data/grants'
import { GALAT_LABELS } from '@/lib/devotionals/schema'
import { jakartaDate } from '@/lib/weeks/content'
import { deleteDevotionalAction } from '../actions'
import { DevotionalForm } from '../DevotionalForm'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { DANGER_BTN, DangerZone } from '@/components/admin/FormParts'

export const instant = false

const todayWib = () => jakartaDate(new Date())

export default async function SuntingRenungan({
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
  const d = /^[0-9a-f-]{36}$/i.test(id) ? await getDevotional(id) : null
  if (!d || (d.branchId !== null && d.branchId !== branchId)) notFound()
  if (!can(user, 'announcement.write', d.branchId)) {
    return <NoAccess title="Renungan">Peran Anda belum diizinkan mengubah renungan ini.</NoAccess>
  }
  const q = await searchParams

  return (
    <AdminPage
      title="Sunting renungan"
      width="narrow"
      back={{ href: '/admin/renungan', label: 'Renungan' }}
    >
      <Flash galat={q.galat} galatMap={GALAT_LABELS} />
      <Panel>
        <DevotionalForm devotional={d} today={todayWib()} churchWide={false} />
      </Panel>
      <DangerZone title="Hapus renungan" description="Yang dihapus tidak bisa dikembalikan.">
        <form action={deleteDevotionalAction}>
          <input type="hidden" name="id" value={d.id} />
          <button type="submit" className={DANGER_BTN}>
            Hapus renungan
          </button>
        </form>
      </DangerZone>
    </AdminPage>
  )
}
