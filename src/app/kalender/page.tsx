import { Suspense } from 'react'
import { KalenderContent } from '@/components/KalenderContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Kalender' }

export default function KalenderPage({
  searchParams,
}: {
  searchParams: Promise<{ hal?: string }>
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Resolved searchParams={searchParams} />
    </Suspense>
  )
}

async function Resolved({ searchParams }: { searchParams: Promise<{ hal?: string }> }) {
  return <KalenderContent hal={(await searchParams).hal} />
}
