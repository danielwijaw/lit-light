import { RowLink } from '@/components/admin/FormParts'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isAllBranches, managedBranchId } from '@/lib/auth/branch'
import { needsMfaReminder } from '@/lib/auth/mfa'
import { can, ROLE_LABELS } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listAudit } from '@/lib/data/audit'
import { listBranches } from '@/lib/data/branches'
import { countPending } from '@/lib/data/giving'
import { countUnread } from '@/lib/data/staff-notifications'
import { countNewRequests } from '@/lib/data/services'
import { AdminPage, Badge, EmptyState, Notice, Panel } from '@/components/admin/AdminPage'
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/ui'
import { getChurchProfile } from '@/lib/data/church'
import { getGrants } from '@/lib/data/grants'
import { getEnv } from '@/lib/env'

// Area pengurus sengaja memblokir & dirender per permintaan: nonce CSP tidak kompatibel dengan shell statis.
export const instant = false

const WAKTU = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const HARI_INI = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** Dasbor hanya menampilkan beberapa aktivitas terakhir; sisanya di /admin/aktivitas. */
const RECENT = 5

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

export default async function AdminHome() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const church = await getChurchProfile()
  const branchId = await managedBranchId(user.grants)
  const canReadAudit = can(user, 'audit.read', null)
  const [audit, unread, newRequests, pendingGiving, branches] = await Promise.all([
    canReadAudit ? listAudit(RECENT) : [],
    countUnread(session.user.id),
    branchId && can(user, 'service_request.manage', branchId) ? countNewRequests(branchId) : 0,
    branchId && can(user, 'giving.approve', branchId) ? countPending(branchId) : 0,
    isAllBranches(user.grants) ? listBranches() : [],
  ])
  const mock = getEnv().USE_MOCK_DATA
  const mfaOn = Boolean((session.user as { twoFactorEnabled?: boolean }).twoFactorEnabled)

  const todo = [
    {
      href: '/admin/pengajuan',
      n: newRequests,
      label: 'Pengajuan baru',
      hint: 'menunggu ditanggapi',
    },
    {
      href: '/admin/keuangan',
      n: pendingGiving,
      label: 'Persembahan',
      hint: 'menunggu persetujuan',
    },
    { href: '/admin/notifikasi', n: unread, label: 'Notifikasi', hint: 'belum dibaca' },
  ]
  const quick = [
    ['/admin/minggu', 'Siapkan Minggu'],
    ['/admin/renungan', 'Tulis renungan'],
    ['/admin/pengumuman', 'Buat pengumuman'],
    ['/admin/jemaat/baru', 'Tambah jemaat'],
  ] as const

  return (
    <AdminPage
      title={`Shalom, ${session.user.name}`}
      description={`${HARI_INI.format(new Date())}${church ? ` · ${church.name}` : ''}`}
      actions={
        needsMfaReminder(user.grants, mfaOn) ? (
          <Link href="/admin/keamanan" className={BTN_SECONDARY}>
            Aktifkan verifikasi 2 langkah
          </Link>
        ) : undefined
      }
    >
      {mock && (
        <Notice kind="warn">
          <strong>Mode demo</strong> — semua data di sini fiktif dan disimpan di memori.
        </Notice>
      )}

      {church && church.setupStep < 5 && can(user, 'user.manage', null) && (
        <section
          aria-labelledby="persiapan"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-board px-6 py-5 text-on-board"
        >
          <div>
            <h2 id="persiapan" className="text-px19 font-extrabold">
              Lanjutkan persiapan situs
            </h2>
            <p className="text-board-soft">
              {church.setupStep} dari 5 langkah selesai. Beranda sudah jadi setelah semuanya terisi.
            </p>
          </div>
          <Link href="/admin/persiapan" className={`${BTN_PRIMARY} !bg-accent !text-on-accent`}>
            Lanjutkan
          </Link>
        </section>
      )}

      <ul className="grid gap-4 sm:grid-cols-3" aria-label="Perlu perhatian">
        {todo.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              className="press flex h-full flex-col gap-1 rounded-2xl border border-line bg-surface p-5 shadow-sm hover:border-primary/60"
            >
              <span className="text-px15 font-semibold text-muted">{t.label}</span>
              <span className="num text-[2.5rem] leading-none text-primary">{t.n}</span>
              <span className="text-px14 text-muted">
                {t.n > 0 ? t.hint : 'tidak ada yang menunggu'}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Panel title="Pintasan" id="pintasan">
        <ul className="flex flex-wrap gap-2">
          {quick.map(([href, label]) => (
            <li key={href}>
              <Link href={href} className={BTN_SECONDARY}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Peran Anda" id="peran">
          {user.grants.length === 0 ? (
            <p>Belum ada peran. Hubungi Admin Gereja.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {user.grants.map((g) => (
                <li key={`${g.role}-${g.branchId}`}>
                  <Badge>
                    {ROLE_LABELS[g.role]} · {g.branchId === null ? 'semua cabang' : 'satu cabang'}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          {branches.length > 0 && (
            <p className="text-px15 text-muted">Cabang: {branches.map((b) => b.name).join(', ')}</p>
          )}
          <p className="text-px15">
            Verifikasi 2 langkah:{' '}
            <Badge tone={mfaOn ? 'ok' : 'warn'}>{mfaOn ? 'aktif' : 'belum aktif'}</Badge>{' '}
            <RowLink href="/admin/keamanan">Keamanan akun</RowLink>
          </p>
        </Panel>

        <Panel title="Jadwal ibadah" id="jadwal">
          {church ? (
            <ul className="flex flex-col divide-y divide-line">
              {church.serviceTimes.map((t) => (
                <li
                  key={`${t.dayOfWeek}-${t.startTime}`}
                  className="flex justify-between gap-2.5 py-2 first:pt-0 last:pb-0"
                >
                  <span>{t.label}</span>
                  <b>
                    {DAYS[t.dayOfWeek]}, {t.startTime.replace(':', '.')}
                  </b>
                </li>
              ))}
            </ul>
          ) : (
            <p>Belum ada data gereja. Jalankan wizard awal atau isi data demo.</p>
          )}
        </Panel>
      </div>

      <Panel
        title="Aktivitas terbaru"
        id="aktivitas"
        flush
        actions={canReadAudit ? <RowLink href="/admin/aktivitas">Lihat semua</RowLink> : undefined}
      >
        {!canReadAudit ? (
          <EmptyState title="Riwayat aktivitas">Hanya dapat dilihat oleh Admin Gereja.</EmptyState>
        ) : audit.length === 0 ? (
          <EmptyState title="Belum ada aktivitas tercatat" />
        ) : (
          <ul className="divide-y divide-line">
            {audit.map((a, i) => (
              <li key={`${a.at}-${i}`} className="flex flex-wrap justify-between gap-2 px-5 py-3">
                <span className="font-semibold">{a.action}</span>
                <span className="text-px15 text-muted">{WAKTU.format(new Date(a.at))} WIB</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </AdminPage>
  )
}
