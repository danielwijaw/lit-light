import type { Metadata } from 'next'
import Link from 'next/link'
import { PublicHeader } from '@/components/PublicHeader'
import { StatusPage } from '@/components/StatusPage'
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/ui'
import { LandingNotFound } from '@/components/landing/LandingNotFound'
import { getSiteChrome } from '@/lib/data/site'
import { isLandingOnly } from '@/lib/landing/mode'

export const metadata: Metadata = { title: 'Halaman tidak ditemukan', robots: { index: false } }

/** 404 untuk semua jalur: tetap memakai header situs bila datanya terbaca. */
export default async function NotFound() {
  // Mode landing: tanpa data gereja/database (jalur berekstensi yang lolos dari proxy sampai ke sini).
  if (isLandingOnly()) return <LandingNotFound />
  const site = await getSiteChrome().catch(() => null)
  return (
    <>
      {site && <PublicHeader {...site} />}
      <StatusPage
        code="404"
        title="Halaman tidak ditemukan"
        actions={
          <>
            <Link href="/" className={BTN_PRIMARY}>
              Ke beranda
            </Link>
            <Link href="/warta" className={BTN_SECONDARY}>
              Lihat warta terbaru
            </Link>
            <Link href="/kalender" className={BTN_SECONDARY}>
              Lihat kalender
            </Link>
          </>
        }
      >
        Alamatnya mungkin salah ketik, atau halamannya sudah dipindah atau dihapus. Dari beranda,
        Bapak/Ibu bisa menemukan jadwal ibadah, warta, dan renungan.
      </StatusPage>
    </>
  )
}
