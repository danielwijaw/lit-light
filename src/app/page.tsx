import { Suspense } from 'react'
import { HomeContent } from '@/components/HomeContent'
import { HomeSkeleton } from '@/components/Skeleton'

export default function Home() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  )
}
