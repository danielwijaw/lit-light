import { ROW_BTN } from '@/components/admin/FormParts'
import { BTN_SECONDARY, LINK_INLINE } from '@/components/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { listNotifications } from '@/lib/data/staff-notifications'
import { getEnv } from '@/lib/env'
import { pushConfig } from '@/lib/push/send'
import { markAllReadAction, markReadAction } from './actions'
import { StaffPushToggle } from './StaffPushToggle'
import { AdminPage, EmptyState, Panel } from '@/components/admin/AdminPage'

export const instant = false
export const metadata = { title: 'Notifikasi' }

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
    <AdminPage
      title="Notifikasi"
      description="Kabar singkat untuk pengurus: pengajuan layanan baru, usulan yang menunggu persetujuan Anda, dan sandi akun yang direset. Isinya tidak memuat data jemaat; buka tautannya untuk rinciannya."
    >
      {unread > 0 && (
        <form action={markAllReadAction}>
          <button type="submit" className={BTN_SECONDARY}>
            Tandai semua sudah dibaca ({unread})
          </button>
        </form>
      )}
      <Panel flush>
        {items.length === 0 ? (
          <EmptyState title="Belum ada notifikasi" />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((n) => (
              <li
                key={n.id}
                className={`flex flex-col gap-2 px-5 py-4 ${n.read ? '' : 'bg-accent/15'}`}
              >
                <p className="font-semibold">
                  {!n.read && <span className="sr-only">Belum dibaca. </span>}
                  {n.title}
                </p>
                <p>{n.body}</p>
                <p className="text-sm text-muted">{when(n.createdAt)}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <Link className={LINK_INLINE} href={n.url}>
                    Buka
                  </Link>
                  {!n.read && (
                    <form action={markReadAction}>
                      <input type="hidden" name="id" value={n.id} />
                      <button type="submit" className={ROW_BTN}>
                        Tandai sudah dibaca
                      </button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Notifikasi di perangkat ini">
        {push ? (
          <div className="flex flex-col gap-3">
            <p>
              Terima pemberitahuan langsung di HP atau komputer ini, tanpa membuka aplikasi. Tidak
              dikirim pukul 21.00–05.00 WIB; daftar di atas tetap lengkap.
            </p>
            <StaffPushToggle publicKey={push.publicKey} />
          </div>
        ) : (
          <p>
            Notifikasi di perangkat belum diaktifkan di instalasi ini. Daftar di atas tetap bekerja.
          </p>
        )}
      </Panel>
    </AdminPage>
  )
}
