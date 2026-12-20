import { redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { GALAT } from '../messages'
import { PageForm } from '../PageForm'

export const instant = false

export default async function HalamanBaru({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'page.edit', branchId)) {
    return <NoAccess title="Halaman baru">Peran Anda belum diizinkan mengelola halaman.</NoAccess>
  }
  const q = await searchParams
  return (
    <AdminPage
      title="Halaman baru"
      width="narrow"
      back={{ href: '/admin/halaman', label: 'Halaman tambahan' }}
    >
      <Flash galat={q.galat} galatMap={GALAT} />
      <Panel>
        <PageForm churchWide={can(user, 'page.edit', null)} />
      </Panel>
    </AdminPage>
  )
}
