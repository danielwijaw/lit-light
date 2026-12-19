import { Suspense } from 'react'
import { MintaDidoakanContent } from '@/components/MintaDidoakanContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Minta didoakan — Lit Light' }

type Q = { terima?: string; galat?: string }

export default function DoaPage({ searchParams }: { searchParams: Promise<Q> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Resolved searchParams={searchParams} />
    </Suspense>
  )
}

async function Resolved({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams
  return <MintaDidoakanContent terima={q.terima === '1'} galat={q.galat} />
}
