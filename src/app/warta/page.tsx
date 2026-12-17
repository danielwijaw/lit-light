import { Suspense } from 'react'
import { WartaContent } from '@/components/WartaContent'

export const metadata = { title: 'Warta — Lit Light' }

export default function WartaPage({
  searchParams,
}: {
  searchParams: Promise<{ kertas?: string }>
}) {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <Resolved searchParams={searchParams} />
    </Suspense>
  )
}

async function Resolved({ searchParams }: { searchParams: Promise<{ kertas?: string }> }) {
  return <WartaContent kertas={(await searchParams).kertas} />
}
