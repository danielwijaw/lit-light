import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { listNotifications } from '@/lib/data/staff-notifications'
import { getEnv } from '@/lib/env'
import { pushConfig } from '@/lib/push/send'
import { markAllReadAction, markReadAction } from './actions'
import { StaffPushToggle } from './StaffPushToggle'

export const instant = false
export const metadata = { title: 'Notifikasi — Lit Light' }

const when = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso))

export default async function NotifikasiPage() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const items = await listNotifications(session.user.id)
  const unread = items.filter((n) => !n.read).length
  const push = getEnv().USE_MOCK_DATA ? null : pushConfig()

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Notifikasi</h1>
      <p>
        Kabar singkat untuk pengurus: pengajuan layanan baru, usulan yang menunggu persetujuan Anda,
        dan sandi akun yang direset. Isinya tidak memuat data jemaat; buka tautannya untuk
        rinciannya.
      </p>
      {unread > 0 && (
        <form action={markAllReadAction}>
          <button type="submit" className="min-h-12 rounded-xl border border-primary/40 px-4">
            Tandai semua sudah dibaca ({unread})
          </button>
        </form>
      )}
      {items.length === 0 ? (
        <p className="rounded-2xl bg-card p-5">Belum ada notifikasi.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((n) => (
            <li
              key={n.id}
              className={`flex flex-col gap-2 rounded-2xl p-5 ${n.read ? 'bg-card' : 'bg-accent/20'}`}
            >
              <p className="font-semibold">
                {!n.read && <span className="sr-only">Belum dibaca. </span>}
                {n.title}
              </p>
              <p>{n.body}</p>
              <p className="text-sm text-muted">{when(n.createdAt)}</p>
              <div className="flex flex-wrap gap-3">
                <Link className="underline" href={n.url}>
                  Buka
                </Link>
                {!n.read && (
                  <form action={markReadAction}>
                    <input type="hidden" name="id" value={n.id} />
                    <button type="submit" className="underline">
                      Tandai sudah dibaca
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <section className="flex flex-col gap-3 rounded-2xl bg-card p-5">
        <h2 className="text-lg font-semibold">Notifikasi di perangkat ini</h2>
        {push ? (
          <>
            <p>
              Terima pemberitahuan langsung di HP atau komputer ini, tanpa membuka aplikasi. Tidak
              dikirim pukul 21.00–05.00 WIB; daftar di atas tetap lengkap.
            </p>
            <StaffPushToggle publicKey={push.publicKey} />
          </>
        ) : (
          <p>
            Notifikasi di perangkat belum diaktifkan di instalasi ini. Daftar di atas tetap bekerja.
          </p>
        )}
      </section>
      <Link className="underline" href="/admin">
        Kembali ke dasbor
      </Link>
    </main>
  )
}
