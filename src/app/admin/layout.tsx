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
import { AdminNav, type NavGroup } from './AdminNav'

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
        { href: '/admin', label: 'Beranda' },
        { href: '/admin/notifikasi', label: 'Notifikasi', badge: unread },
      ],
    },
    {
      title: 'Mingguan',
      items: [
        { href: '/admin/minggu', label: 'Siapkan Minggu' },
        { href: '/admin/renungan', label: 'Renungan' },
        { href: '/admin/pengumuman', label: 'Pengumuman' },
        { href: '/admin/khotbah', label: 'Khotbah' },
        { href: '/admin/kalender', label: 'Kalender' },
        { href: '/admin/doa', label: 'Doa' },
      ],
    },
    {
      title: 'Jemaat',
      items: [
        { href: '/admin/jemaat', label: 'Jemaat' },
        { href: '/admin/tamu', label: 'Tamu' },
        { href: '/admin/komsel', label: 'Komsel' },
        { href: '/admin/penatalayanan', label: 'Jadwal pelayanan' },
        { href: '/admin/pengajuan', label: 'Pengajuan', badge: newRequests },
      ],
    },
    {
      title: 'Situs',
      items: [
        { href: '/admin/halaman', label: 'Halaman situs' },
        { href: '/admin/keuangan', label: 'Keuangan', badge: pendingGiving },
      ],
    },
    {
      title: 'Pengaturan',
      items: [
        { href: '/admin/profil', label: 'Profil gereja' },
        { href: '/admin/sambutan', label: 'Sambutan tamu' },
        { href: '/admin/pengurus', label: 'Akun pengurus' },
        { href: '/admin/peran', label: 'Peran pengurus' },
        { href: '/admin/keamanan', label: 'Keamanan akun' },
        { href: '/admin/retensi', label: 'Masa simpan data' },
        { href: '/admin/surat/format', label: 'Format surat' },
        { href: '/admin/media-bersih', label: 'Gambar tak terpakai' },
      ],
    },
  ]
  return (
    <div data-admin className="flex min-h-screen flex-col md:flex-row">
      <AdminNav groups={groups} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
