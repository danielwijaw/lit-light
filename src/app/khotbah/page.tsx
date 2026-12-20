import { Suspense } from 'react'
import { KhotbahContent } from '@/components/KhotbahContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Khotbah' }

export default function KhotbahPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <KhotbahContent />
    </Suspense>
  )
}
