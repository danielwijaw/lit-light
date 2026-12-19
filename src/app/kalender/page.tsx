import { Suspense } from 'react'
import { KalenderContent } from '@/components/KalenderContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Kalender — Lit Light' }

export default function KalenderPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <KalenderContent />
    </Suspense>
  )
}
