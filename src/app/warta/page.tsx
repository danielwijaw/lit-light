import { Suspense } from 'react'
import { WartaContent } from '@/components/WartaContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Warta — Lit Light' }

export default function WartaPage({
  searchParams,
}: {
  searchParams: Promise<{ kertas?: string }>
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Resolved searchParams={searchParams} />
    </Suspense>
  )
}

async function Resolved({ searchParams }: { searchParams: Promise<{ kertas?: string }> }) {
  return <WartaContent kertas={(await searchParams).kertas} />
}
