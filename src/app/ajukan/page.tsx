import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AjukanList } from '@/components/AjukanContent'

export const metadata: Metadata = { title: 'Ajukan layanan — Lit Light' }

export default function AjukanPage() {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <AjukanList />
    </Suspense>
  )
}
