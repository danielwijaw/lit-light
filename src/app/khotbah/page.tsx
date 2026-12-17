import { Suspense } from 'react'
import { KhotbahContent } from '@/components/KhotbahContent'

export const metadata = { title: 'Khotbah — Lit Light' }

export default function KhotbahPage() {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <KhotbahContent />
    </Suspense>
  )
}
