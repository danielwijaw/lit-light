import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Ajukan } from '@/components/AjukanContent'

export const metadata: Metadata = { title: 'Ajukan pelayanan — Lit Light' }

type P = { searchParams: Promise<{ jenis?: string; galat?: string }> }

export default function AjukanPage(props: P) {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <Resolved {...props} />
    </Suspense>
  )
}

async function Resolved({ searchParams }: P) {
  const q = await searchParams
  return <Ajukan jenis={q.jenis} galat={q.galat} />
}
