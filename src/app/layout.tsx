import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { DEFAULT_THEME } from '@/lib/theme/presets'
import './globals.css'

export const metadata: Metadata = {
  title: 'Lit Light',
  description: 'Pelita kecil untuk gereja kecil.',
  icons: { apple: '/apple-touch-icon.png' },
}

// Tema per gereja/cabang menyusul lewat church_settings.theme; sementara preset bawaan.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" data-theme={DEFAULT_THEME}>
      <body className="min-h-screen">
        {children}
        <footer className="px-6 py-6 text-center text-base print:hidden">
          <Link className="underline" href="/privasi">
            Kebijakan Privasi
          </Link>
        </footer>
      </body>
    </html>
  )
}
