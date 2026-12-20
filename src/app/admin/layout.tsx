import type { ReactNode } from 'react'
import { Suspense } from 'react'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getRawSession } from '@/lib/auth/session'
import { countPending } from '@/lib/data/giving'
import { countUnread } from '@/lib/data/staff-notifications'
import { getGrants } from '@/lib/data/grants'
import { countNewRequests } from '@/lib/data/services'
import { ListSkeleton } from '@/components/Skeleton'
import { isAllBranches } from '@/lib/auth/branch'
import { ROLE_LABELS } from '@/lib/auth/permissions'
import { listBranches } from '@/lib/data/branches'
import { getChurchProfile } from '@/lib/data/church'
import { AdminNav, type NavGroup } from './AdminNav'
import { BranchBar } from './BranchBar'

/** Kerangka area pengurus (kanvas Dasbor): sidebar bila ada sesi; halaman masuk tetap polos. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  )
}

async function Shell({ children }: { children: ReactNode }) {
  // Sesi mentah: layar ganti sandi harus tetap terbuka untuk akun ber-sandi sementara (halaman lain dijaga getSession).
  const session = await getRawSession()
  if (!session || session.user.mustChangePassword) return <div data-admin>{children}</div>

  const grants = await getGrants(session.user.id)
  const user = { id: session.user.id, grants }
  const branchId = await managedBranchId(grants)
  const [unread, newRequests, pendingGiving] = await Promise.all([
    countUnread(session.user.id),
    branchId && can(user, 'service_request.manage', branchId) ? countNewRequests(branchId) : 0,
    branchId && can(user, 'giving.approve', branchId) ? countPending(branchId) : 0,
  ])
  const groups: NavGroup[] = [
    {
      title: '',
      items: [
        { href: '/admin', icon: 'home', label: 'Beranda' },
        { href: '/admin/notifikasi', icon: 'bell', label: 'Notifikasi', badge: unread },
      ],
    },
    {
      title: 'Mingguan',
      items: [
        { href: '/admin/minggu', icon: 'week', label: 'Siapkan Minggu' },
        { href: '/admin/renungan', icon: 'book', label: 'Renungan' },
        { href: '/admin/pengumuman', icon: 'megaphone', label: 'Pengumuman' },
        { href: '/admin/khotbah', icon: 'mic', label: 'Khotbah' },
        { href: '/admin/kalender', icon: 'calendar', label: 'Kalender' },
        { href: '/admin/doa', icon: 'heart', label: 'Doa' },
      ],
    },
    {
      title: 'Jemaat',
      items: [
        { href: '/admin/jemaat', icon: 'users', label: 'Jemaat' },
        { href: '/admin/tamu', icon: 'userplus', label: 'Tamu' },
        { href: '/admin/komsel', icon: 'group', label: 'Komsel' },
        { href: '/admin/penatalayanan', icon: 'hands', label: 'Jadwal pelayanan' },
        { href: '/admin/pengajuan', icon: 'inbox', label: 'Pengajuan', badge: newRequests },
      ],
    },
    {
      title: 'Situs',
      items: [
        { href: '/admin/halaman', icon: 'file', label: 'Halaman situs' },
        { href: '/admin/keuangan', icon: 'wallet', label: 'Keuangan', badge: pendingGiving },
      ],
    },
    {
      title: 'Pengaturan',
      items: [
        { href: '/admin/profil', icon: 'settings', label: 'Profil gereja' },
        { href: '/admin/cabang', icon: 'building', label: 'Cabang' },
        { href: '/admin/sambutan', icon: 'mail', label: 'Sambutan tamu' },
        { href: '/admin/pengurus', icon: 'users', label: 'Akun pengurus' },
        { href: '/admin/peran', icon: 'key', label: 'Peran pengurus' },
        { href: '/admin/keamanan', icon: 'shield', label: 'Keamanan akun' },
        { href: '/admin/retensi', icon: 'clock', label: 'Masa simpan data' },
        { href: '/admin/surat/format', icon: 'list', label: 'Format surat' },
        { href: '/admin/media-bersih', icon: 'image', label: 'Gambar tak terpakai' },
        ...(can(user, 'audit.read', null)
          ? [{ href: '/admin/aktivitas', icon: 'clock', label: 'Log aktivitas' } as const]
          : []),
      ],
    },
  ]
  const church = await getChurchProfile()
  const branches = isAllBranches(grants) ? await listBranches() : []
  const roles = [...new Set(grants.map((g) => ROLE_LABELS[g.role]))].join(', ')
  return (
    <div data-admin className="flex min-h-screen flex-col bg-card md:flex-row">
      <AdminNav groups={groups} name={session.user.name} role={roles || 'Tanpa peran'} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-10 flex min-h-[60px] items-center justify-end gap-4 md:justify-between border-b border-line bg-surface px-4 py-2 md:px-8 print:hidden">
          <p className="hidden min-w-0 flex-1 truncate font-bold md:block">
            {church?.name ?? 'Lit Light'}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            {branchId && <BranchBar grants={grants} branches={branches} current={branchId} />}
            <a
              href="/"
              target="_blank"
              rel="noopener"
              className="press-sm inline-flex min-h-[40px] items-center rounded-lg px-3 font-semibold text-primary hover:bg-card"
            >
              Lihat situs ↗
            </a>
          </div>
        </div>
        <div className="flex-1">{children}</div>
      </div>
    </div>
  )
}
