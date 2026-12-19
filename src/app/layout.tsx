import type { Metadata } from 'next'
import { Barlow_Condensed, Literata, Plus_Jakarta_Sans } from 'next/font/google'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { NavProgress } from '@/components/NavProgress'
import { RegisterServiceWorker } from '@/components/RegisterServiceWorker'
import { getChurchTextScale, getChurchTheme } from '@/lib/data/church'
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
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'),
  title: 'Lit Light',
  description: 'Pelita kecil untuk gereja kecil.',
  icons: { apple: '/apple-touch-icon.png' },
}

// Tema per gereja dari `churches.theme` (di-cache; fallback Pelita).
export default async function RootLayout({ children }: { children: ReactNode }) {
  const [theme, textScale] = await Promise.all([getChurchTheme(), getChurchTextScale()])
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
          <footer className="site-footer px-6 py-6 text-center text-base print:hidden">
            <Link className="underline" href="/privasi">
              Kebijakan Privasi
            </Link>
          </footer>
        </div>
        <RegisterServiceWorker />
      </body>
    </html>
  )
}
