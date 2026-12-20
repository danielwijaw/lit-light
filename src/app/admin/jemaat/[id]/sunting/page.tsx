import { notFound, redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getMember, listHouseholds } from '@/lib/data/members'
import { MemberForm } from '../../MemberForm'

export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan melakukan itu.',
  isian:
    'Ada isian yang belum tepat (nama wajib, tanggal harus nyata, nomor WhatsApp harus benar).',
  rumah: 'Rumah tangga yang dipilih tidak ditemukan di cabang ini.',
}

export default async function SuntingJemaat({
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
  if (!branchId || !can(user, 'member.write', branchId)) {
    return (
      <NoAccess title="Ubah data jemaat">Peran Anda belum diizinkan mengubah data jemaat.</NoAccess>
    )
  }
  const { id } = await params
  const member = /^[0-9a-f-]{36}$/i.test(id) ? await getMember(branchId, id) : null
  if (!member) notFound()
  if (member.anonymizedAt || member.archive) {
    return (
      <NoAccess title="Ubah data jemaat">
        {member.anonymizedAt
          ? 'Data jemaat yang sudah dianonimkan tidak dapat diubah.'
          : 'Jemaat yang diarsipkan tidak dapat diubah. Pulihkan dulu di bagian Arsip.'}
      </NoAccess>
    )
  }
  const q = await searchParams
  return (
    <AdminPage
      title={`Ubah data ${member.fullName}`}
      width="narrow"
      back={{ href: `/admin/jemaat/${member.id}`, label: member.fullName }}
    >
      <Flash galat={q.galat} galatMap={GALAT} />
      <Panel>
        <MemberForm member={member} households={await listHouseholds(branchId)} />
      </Panel>
    </AdminPage>
  )
}
