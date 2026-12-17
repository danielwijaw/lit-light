import type { Metadata } from 'next'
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
      <body className="min-h-screen">{children}</body>
    </html>
  )
}
