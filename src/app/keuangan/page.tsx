import { Suspense } from 'react'
import { KeuanganContent } from '@/components/KeuanganContent'

export const metadata = { title: 'Keuangan & persembahan — Lit Light' }

export default function KeuanganPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <Resolved searchParams={searchParams} />
    </Suspense>
  )
}

// Mode "tautan khusus": hanya dibuka lewat tautan yang memuat ?t=1 (tidak ada di navigasi).
async function Resolved({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  return <KeuanganContent viaLink={(await searchParams).t === '1'} />
}
