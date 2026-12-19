import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { RenunganDetail } from '@/components/RenunganContent'
import { PageSkeleton } from '@/components/Skeleton'

export default function RenunganItemPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Resolved params={params} />
    </Suspense>
  )
}

async function Resolved({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  return <RenunganDetail id={id} />
}
