import { Suspense } from 'react'
import { KeuanganContent } from '@/components/KeuanganContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Keuangan & persembahan — Lit Light' }

export default function KeuanganPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Resolved searchParams={searchParams} />
    </Suspense>
  )
}

// Mode "tautan khusus": hanya dibuka lewat tautan yang memuat ?t=1 (tidak ada di navigasi).
async function Resolved({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  return <KeuanganContent viaLink={(await searchParams).t === '1'} />
}
