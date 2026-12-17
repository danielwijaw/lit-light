import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SambungContent } from '@/components/SambungContent'

export const metadata: Metadata = {
  title: 'Sambungkan HP',
  robots: { index: false, follow: false },
}

export default function TautanPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <Resolved params={params} />
    </Suspense>
  )
}

async function Resolved({ params }: { params: Promise<{ token: string }> }) {
  return <SambungContent token={(await params).token} />
}
