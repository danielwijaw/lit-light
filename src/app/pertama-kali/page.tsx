import { Suspense } from 'react'
import { PertamaKaliContent } from '@/components/PertamaKaliContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Baru pertama kali datang? — Lit Light' }

export default function PertamaKaliPage({
  searchParams,
}: {
  searchParams: Promise<{ terima?: string; galat?: string }>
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
  searchParams: Promise<{ terima?: string; galat?: string }>
}) {
  const q = await searchParams
  return <PertamaKaliContent terima={q.terima === '1'} galat={q.galat} />
}
