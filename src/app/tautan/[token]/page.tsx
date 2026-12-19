import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SambungContent } from '@/components/SambungContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata: Metadata = {
  title: 'Sambungkan HP',
  robots: { index: false, follow: false },
}

export default function TautanPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Resolved params={params} />
    </Suspense>
  )
}

async function Resolved({ params }: { params: Promise<{ token: string }> }) {
  return <SambungContent token={(await params).token} />
}
