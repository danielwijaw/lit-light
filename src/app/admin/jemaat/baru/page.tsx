import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listHouseholds } from '@/lib/data/members'
import { MemberForm } from '../MemberForm'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'

export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan menambah jemaat.',
  isian:
    'Ada isian yang belum tepat (nama wajib, tanggal harus nyata, nomor WhatsApp harus benar).',
  rumah: 'Rumah tangga yang dipilih tidak ditemukan di cabang ini.',
}

export default async function JemaatBaru({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'member.write', branchId)) {
    return <NoAccess title="Tambah jemaat">Peran Anda belum diizinkan menambah jemaat.</NoAccess>
  }
  const { galat } = await searchParams
  return (
    <AdminPage
      title="Tambah jemaat"
      width="narrow"
      back={{ href: '/admin/jemaat', label: 'Jemaat' }}
    >
      <Flash galat={galat} galatMap={GALAT} />
      <Panel>
        <MemberForm households={await listHouseholds(branchId)} />
      </Panel>
    </AdminPage>
  )
}
