import { Suspense } from 'react'
import { WartaContent } from '@/components/WartaContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Warta — Lit Light' }

type P = {
  params: Promise<{ tanggal: string }>
  searchParams: Promise<{ kertas?: string }>
}

export default function WartaTanggalPage(props: P) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Resolved {...props} />
    </Suspense>
  )
}

async function Resolved({ params, searchParams }: P) {
  return <WartaContent startsOn={(await params).tanggal} kertas={(await searchParams).kertas} />
}
