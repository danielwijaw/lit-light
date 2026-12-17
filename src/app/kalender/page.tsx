import { Suspense } from 'react'
import { KalenderContent } from '@/components/KalenderContent'

export const metadata = { title: 'Kalender — Lit Light' }

export default function KalenderPage() {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <KalenderContent />
    </Suspense>
  )
}
