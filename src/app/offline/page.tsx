import Link from 'next/link'
import { StatusPage } from '@/components/StatusPage'
import { BTN_PRIMARY } from '@/components/ui'

export const metadata = { title: 'Sedang offline', robots: { index: false } }

/** Dipasang service worker saat halaman yang diminta tak ada di cache dan jaringan putus (D-76). Statis, tanpa data. */
export default function OfflinePage() {
  return (
    <StatusPage
      title="Sedang offline"
      actions={
        <Link className={BTN_PRIMARY} href="/">
          Ke beranda
        </Link>
      }
    >
      Halaman ini belum tersimpan di HP Anda dan sinyal sedang tidak ada. Coba lagi saat sinyal
      kembali. Halaman yang pernah Anda buka (beranda, kalender, warta, renungan) tetap bisa dibaca.
    </StatusPage>
  )
}
