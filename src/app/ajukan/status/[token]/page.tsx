import type { Metadata } from 'next'
import { Suspense } from 'react'
import { StatusPengajuan } from '@/components/AjukanContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata: Metadata = {
  title: 'Status pengajuan — Lit Light',
  robots: { index: false, follow: false },
}

type P = {
  params: Promise<{ token: string }>
  searchParams: Promise<{ baru?: string }>
}

export default function StatusPage(props: P) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Resolved {...props} />
    </Suspense>
  )
}

async function Resolved({ params, searchParams }: P) {
  return <StatusPengajuan token={(await params).token} baru={(await searchParams).baru === '1'} />
}
