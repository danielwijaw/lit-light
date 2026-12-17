import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getAnnouncement } from '@/lib/data/announcements'
import { getGrants } from '@/lib/data/grants'
import { jakartaDate } from '@/lib/weeks/content'
import { deleteAnnouncementAction } from '../actions'
import { AnnouncementForm } from '../AnnouncementForm'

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
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Pengumuman</h1>
        <p>Peran Anda belum diizinkan mengubah pengumuman ini.</p>
      </main>
    )
  }
  const q = await searchParams

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <Link className="underline" href="/admin/pengumuman">
        Kembali ke daftar
      </Link>
      <h1 className="text-2xl font-semibold text-primary">Sunting pengumuman</h1>
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          Isian belum tepat, izin keluarga belum dicentang, atau Anda belum diizinkan.
        </p>
      )}
      <AnnouncementForm announcement={a} today={todayWib()} churchWide={false} />
      <form action={deleteAnnouncementAction} className="rounded-2xl border border-red-700/50 p-4">
        <input type="hidden" name="id" value={a.id} />
        <button type="submit" className="min-h-12 rounded-xl border border-red-700 px-8">
          Hapus pengumuman
        </button>
      </form>
    </main>
  )
}
