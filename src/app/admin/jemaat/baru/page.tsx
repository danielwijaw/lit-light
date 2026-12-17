import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listHouseholds } from '@/lib/data/members'
import { MemberForm } from '../MemberForm'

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
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Tambah jemaat</h1>
        <p>Peran Anda belum diizinkan menambah jemaat.</p>
      </main>
    )
  }
  const { galat } = await searchParams
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <Link className="underline" href="/admin/jemaat">
        Kembali ke daftar
      </Link>
      <h1 className="text-2xl font-semibold text-primary">Tambah jemaat</h1>
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      <MemberForm households={await listHouseholds(branchId)} />
    </main>
  )
}
