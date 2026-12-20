import type { Metadata } from 'next'
import { Barlow_Condensed, Literata, Plus_Jakarta_Sans } from 'next/font/google'
import type { ReactNode } from 'react'
import { NavProgress } from '@/components/NavProgress'
import { PublicFooter } from '@/components/PublicFooter'
import { RegisterServiceWorker } from '@/components/RegisterServiceWorker'
import { getChurchTextScale, getChurchTheme } from '@/lib/data/church'
import { getSiteChrome } from '@/lib/data/site'
import { siteUrl } from '@/lib/landing/links'
import { isLandingOnly } from '@/lib/landing/mode'
import './globals.css'

// Font kanvas desain v2, di-host sendiri oleh Next (tanpa permintaan ke Google saat dibuka; CSP tidak berubah).
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
})
const barlow = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-barlow',
  display: 'swap',
})
const literata = Literata({
  subsets: ['latin'],
  weight: ['500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-literata',
  display: 'swap',
})

// Dasar URL gambar OG/Twitter (kartu warta dll.): tanpa ini tautan yang dibagikan menunjuk ke localhost.
// NEXT_PUBLIC_* non-rahasia, dibaca langsung agar `next build` tak butuh env lengkap di sini.
const BASE = new URL(process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000')
// Mode landing memakai satu sumber URL yang sama dengan canonical/OG/sitemap (`siteUrl`).

/**
 * Identitas tab, hasil pencarian, dan tautan yang dibagikan: nama + logo gereja bila ada, jika tidak "Lit Light"
 * dengan lambang pelita bawaan. Judul halaman cukup `title: 'Warta'`; templat menambahkan nama gereja.
 */
export async function generateMetadata(): Promise<Metadata> {
  // Mode landing (docs/landing.md §9): tanpa data gereja/database; judul dan deskripsi diisi halaman landing sendiri.
  if (isLandingOnly())
    return {
      metadataBase: new URL(siteUrl()),
      applicationName: 'Lit Light',
      icons: { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
      openGraph: { siteName: 'Lit Light', locale: 'id_ID', type: 'website' },
    }
  const site = await getSiteChrome()
  const name = site.churchName
  const logo = site.logoMediaId ? `/media/${site.logoMediaId}` : null
  return {
    metadataBase: BASE,
    applicationName: name,
    title: { default: name, template: `%s · ${name}` },
    description:
      site.tagline ||
      (site.hasChurch
        ? `Jadwal ibadah, warta, renungan, dan pengumuman ${name}.`
        : 'Pelita kecil untuk gereja kecil.'),
    icons: { icon: logo ?? '/icon.svg', apple: logo ?? '/apple-touch-icon.png' },
    openGraph: { siteName: name, locale: 'id_ID', type: 'website' },
  }
}

// Tema per gereja dari `churches.theme` (di-cache; fallback Pelita).
export default async function RootLayout({ children }: { children: ReactNode }) {
  if (isLandingOnly())
    return (
      <html
        lang="id"
        data-theme="laut"
        className={`${jakarta.variable} ${barlow.variable} ${literata.variable}`}
      >
        <body className="min-h-screen">{children}</body>
      </html>
    )
  const [theme, textScale, site] = await Promise.all([
    getChurchTheme(),
    getChurchTextScale(),
    getSiteChrome(),
  ])
  return (
    <html
      lang="id"
      data-theme={theme}
      data-size={textScale}
      data-default-size={textScale}
      className={`${jakarta.variable} ${barlow.variable} ${literata.variable}`}
    >
      <body className="min-h-screen">
        <NavProgress />
        <div className="site-frame">
          {children}
          <div className="site-footer print:hidden">
            <PublicFooter {...site} />
          </div>
        </div>
        <RegisterServiceWorker />
      </body>
    </html>
  )
}
