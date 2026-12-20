import { notFound, redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { DANGER_BTN, DangerZone } from '@/components/admin/FormParts'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getType } from '@/lib/data/services'
import { deleteTypeAction } from '../actions'
import { GALAT } from '../messages'
import { TypeForm } from '../TypeForm'

export const instant = false

export default async function SuntingLayanan({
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
  if (!branchId || !can(user, 'service_request.manage', branchId)) {
    return (
      <NoAccess title="Sunting jenis layanan">
        Peran Anda belum diizinkan mengatur jenis layanan.
      </NoAccess>
    )
  }
  const { id } = await params
  const type = /^[0-9a-f-]{36}$/i.test(id) ? await getType(branchId, id) : null
  if (!type) notFound()
  const { galat } = await searchParams
  return (
    <AdminPage
      title={type.name}
      width="narrow"
      back={{ href: '/admin/layanan', label: 'Jenis layanan' }}
    >
      <Flash galat={galat} galatMap={GALAT} />
      <Panel>
        <TypeForm type={type} />
      </Panel>
      <DangerZone
        title="Hapus jenis layanan"
        description="Jenis yang sudah punya pengajuan tidak bisa dihapus; nonaktifkan saja."
      >
        <form action={deleteTypeAction}>
          <input type="hidden" name="id" value={type.id} />
          <button type="submit" className={DANGER_BTN}>
            Hapus jenis layanan
          </button>
        </form>
      </DangerZone>
    </AdminPage>
  )
}
