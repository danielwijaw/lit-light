import { Suspense } from 'react'
import { KomselContent } from '@/components/KomselContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Komsel — Lit Light' }

export default function KomselPage({
  searchParams,
}: {
  searchParams: Promise<{ cabang?: string; wilayah?: string; hari?: string }>
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <KomselContent searchParams={searchParams} />
    </Suspense>
  )
}
