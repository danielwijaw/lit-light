import { notFound, redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { DANGER_BTN, DangerZone } from '@/components/admin/FormParts'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getKomsel } from '@/lib/data/komsel'
import { deleteKomselAction } from '../actions'
import { KomselForm } from '../KomselForm'
import { GALAT } from '../messages'

export const instant = false

export default async function SuntingKomsel({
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
  const k = /^[0-9a-f-]{36}$/i.test(id) ? await getKomsel(id) : null
  if (!k || k.branchId !== branchId) notFound()
  if (!can(user, 'komsel.manage', branchId)) {
    return <NoAccess title="Sunting komsel">Peran Anda belum diizinkan mengelola komsel.</NoAccess>
  }
  const q = await searchParams
  return (
    <AdminPage
      title="Sunting komsel"
      width="narrow"
      back={{ href: '/admin/komsel', label: 'Komsel' }}
    >
      <Flash galat={q.galat} galatMap={GALAT} />
      <Panel>
        <KomselForm komsel={k} />
      </Panel>
      <DangerZone title="Hapus komsel" description="Yang dihapus tidak bisa dikembalikan.">
        <form action={deleteKomselAction}>
          <input type="hidden" name="id" value={k.id} />
          <button type="submit" className={DANGER_BTN}>
            Hapus komsel
          </button>
        </form>
      </DangerZone>
    </AdminPage>
  )
}
