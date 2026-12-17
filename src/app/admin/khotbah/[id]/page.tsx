import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getSermon } from '@/lib/data/sermons'
import { jakartaDate } from '@/lib/weeks/content'
import { deleteSermonAction } from '../actions'
import { SermonForm } from '../SermonForm'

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
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Khotbah</h1>
        <p>Peran Anda belum diizinkan mengubah khotbah ini.</p>
      </main>
    )
  }
  const q = await searchParams

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <Link className="underline" href="/admin/khotbah">
        Kembali ke daftar
      </Link>
      <h1 className="text-2xl font-semibold text-primary">Sunting khotbah</h1>
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          Isian belum tepat atau Anda belum diizinkan.
        </p>
      )}
      <SermonForm sermon={s} today={jakartaDate(new Date())} />
      <form action={deleteSermonAction} className="rounded-2xl border border-red-700/50 p-4">
        <input type="hidden" name="id" value={s.id} />
        <button type="submit" className="min-h-12 rounded-xl border border-red-700 px-8">
          Hapus khotbah
        </button>
      </form>
    </main>
  )
}
