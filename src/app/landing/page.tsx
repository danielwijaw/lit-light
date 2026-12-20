import type { Metadata } from 'next'
import { LandingPage } from '@/components/landing/LandingPage'
import { siteUrl } from '@/lib/landing/links'

const TITLE = 'Lit Light — Aplikasi Gereja Gratis dan Open Source untuk Gereja Kecil'
const DESC =
  'Isi sekali tiap minggu, situs, warta, pesan WhatsApp, dan slide gereja langsung jadi. Gratis, berbahasa Indonesia, lisensi MIT, tanpa NIK.'

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  alternates: { canonical: siteUrl() },
  openGraph: { title: TITLE, description: DESC, url: siteUrl(), type: 'website', locale: 'id_ID' },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
}

// Hanya hidup di mode LANDING_ONLY; proxy menulis ulang `/` ke sini dan mem-404-kan `/landing` di mode aplikasi.
export default function Landing() {
  return <LandingPage />
}
