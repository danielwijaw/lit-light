import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isExpired, isUpcoming, KIND_LABELS, STATUS_LABELS } from '@/lib/announcements/schema'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listAnnouncements } from '@/lib/data/announcements'
import { getGrants } from '@/lib/data/grants'
import { jakartaDate } from '@/lib/weeks/content'
import { AnnouncementForm } from './AnnouncementForm'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengelola pengumuman ini.',
  isian: 'Isian belum tepat. Judul wajib diisi, tanggal harus nyata, dan periode tidak terbalik.',
  izin_keluarga: 'Sukacita dan dukacita yang diterbitkan wajib dicentang izin keluarganya.',
}
const OK: Record<string, string> = {
  dibuat: 'Pengumuman disimpan.',
  diubah: 'Perubahan tersimpan.',
  dihapus: 'Pengumuman dihapus.',
}
const PUSH: Record<string, string> = {
  sent: 'Notifikasi terkirim.',
  quiet: 'Notifikasi tidak dikirim: sedang jam tenang (21.00–05.00).',
  duplicate: 'Notifikasi untuk pengumuman ini sudah pernah dikirim.',
  disabled: 'Notifikasi belum diaktifkan di server.',
  empty: 'Belum ada yang berlangganan.',
  belum: 'Notifikasi tidak dikirim: hanya untuk pengumuman umum yang terbit dan sedang tampil.',
  kosong: 'Belum ada yang berlangganan.',
}
const todayWib = () => jakartaDate(new Date())

export default async function KelolaPengumuman({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; galat?: string; push?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'announcement.write', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Pengumuman</h1>
        <p>Peran Anda belum diizinkan mengelola pengumuman.</p>
      </main>
    )
  }

  const q = await searchParams
  const today = todayWib()
  const items = await listAnnouncements(branchId)

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Pengumuman & kabar jemaat</h1>
      {q.ok && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[q.ok] ?? 'Tersimpan.'}
        </p>
      )}
      {q.push && PUSH[q.push] && (
        <p role="status" className="rounded-xl bg-card p-4">
          {PUSH[q.push]}
        </p>
      )}
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {items.length === 0 && <li>Belum ada pengumuman.</li>}
        {items.map((a) => (
          <li key={a.id} className="flex flex-col gap-1 rounded-2xl bg-card p-4">
            <p className="text-lg font-semibold">{a.title}</p>
            <p>
              {KIND_LABELS[a.kind]} · {a.startsOn} s.d. {a.endsOn} ·{' '}
              {isUpcoming(a, today)
                ? 'Terjadwal'
                : isExpired(a, today)
                  ? 'Sudah berakhir'
                  : STATUS_LABELS[a.status]}
              {a.branchId === null ? ' · seluruh gereja' : ''}
            </p>
            <Link
              href={`/admin/pengumuman/${a.id}`}
              className="inline-flex min-h-12 items-center self-start underline"
            >
              Sunting
            </Link>
          </li>
        ))}
      </ul>
      <section
        aria-labelledby="baru"
        className="flex flex-col gap-4 rounded-2xl border border-primary/30 p-4"
      >
        <h2 id="baru" className="text-xl font-semibold">
          Pengumuman baru
        </h2>
        <AnnouncementForm today={today} churchWide={can(user, 'announcement.write', null)} />
      </section>
    </main>
  )
}
