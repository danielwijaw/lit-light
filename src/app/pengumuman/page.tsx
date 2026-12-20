import { Suspense } from 'react'
import { PengumumanContent } from '@/components/PengumumanContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Pengumuman' }

export default function PengumumanPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PengumumanContent />
    </Suspense>
  )
}
