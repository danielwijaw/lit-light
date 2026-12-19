import Link from 'next/link'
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
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Renungan</h1>
        <p>Peran Anda belum diizinkan mengubah renungan ini.</p>
      </main>
    )
  }
  const q = await searchParams

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <Link className="underline" href="/admin/renungan">
        Kembali ke daftar
      </Link>
      <h1 className="text-2xl font-semibold text-primary">Sunting renungan</h1>
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT_LABELS[q.galat] ?? 'Isian belum tepat atau Anda belum diizinkan.'}
        </p>
      )}
      <DevotionalForm devotional={d} today={todayWib()} churchWide={false} />
      <form action={deleteDevotionalAction} className="rounded-2xl border border-red-700/50 p-4">
        <input type="hidden" name="id" value={d.id} />
        <button type="submit" className="min-h-12 rounded-xl border border-red-700 px-8">
          Hapus renungan
        </button>
      </form>
    </main>
  )
}
