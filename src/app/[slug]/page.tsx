import { Suspense } from 'react'
import { PageContent } from '@/components/PageContent'
import { PageSkeleton } from '@/components/Skeleton'

export default function SlugPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Resolved params={params} />
    </Suspense>
  )
}

async function Resolved({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <PageContent slug={slug} />
}
