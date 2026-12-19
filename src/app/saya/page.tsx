import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SayaContent } from '@/components/SayaContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata: Metadata = { title: 'Jadwal saya', robots: { index: false, follow: false } }

export default function SayaPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; galat?: string }>
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Resolved searchParams={searchParams} />
    </Suspense>
  )
}

async function Resolved({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; galat?: string }>
}) {
  return <SayaContent {...await searchParams} />
}
