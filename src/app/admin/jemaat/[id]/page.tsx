import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getMember, listHouseholds } from '@/lib/data/members'
import { ageOf, birthLabel, isChild } from '@/lib/members/schema'
import { MemberForm } from '../MemberForm'

export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengubah jemaat.',
  isian:
    'Ada isian yang belum tepat (nama wajib, tanggal harus nyata, nomor WhatsApp harus benar).',
  rumah: 'Rumah tangga yang dipilih tidak ditemukan di cabang ini.',
}

export default async function DetailJemaat({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ok?: string; galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'member.read', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Jemaat</h1>
        <p>Peran Anda belum diizinkan melihat data jemaat.</p>
      </main>
    )
  }

  const { id } = await params
  const member = /^[0-9a-f-]{36}$/i.test(id) ? await getMember(branchId, id) : null
  if (!member) notFound()
  const q = await searchParams
  const canWrite = can(user, 'member.write', branchId)
  const age = ageOf(member)

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <Link className="underline" href="/admin/jemaat">
        Kembali ke daftar
      </Link>
      <h1 className="text-2xl font-semibold text-primary">{member.fullName}</h1>
      {q.ok && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {q.ok === 'dibuat' ? 'Jemaat ditambahkan.' : 'Perubahan tersimpan.'}
        </p>
      )}
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {birthLabel(member) && (
          <>
            <dt className="font-semibold">Lahir</dt>
            <dd>
              {birthLabel(member)}
              {age !== null && ` (${age} tahun)`}
            </dd>
          </>
        )}
        {member.household && (
          <>
            <dt className="font-semibold">Rumah tangga</dt>
            <dd>{member.household.name}</dd>
          </>
        )}
      </dl>
      {isChild(member) && (
        <p role="note" className="rounded-xl bg-accent/20 p-4">
          Anak di bawah 18 tahun. Data anak tidak ditampilkan di luar pengurus tanpa persetujuan
          orang tua atau wali (pencatatan persetujuan menyusul di Fase 2).
        </p>
      )}
      {canWrite ? (
        <MemberForm member={member} households={await listHouseholds(branchId)} />
      ) : (
        <p>Peran Anda hanya dapat melihat data ini.</p>
      )}
    </main>
  )
}
