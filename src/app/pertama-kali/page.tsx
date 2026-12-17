import { Suspense } from 'react'
import { PertamaKaliContent } from '@/components/PertamaKaliContent'

export const metadata = { title: 'Baru pertama kali datang? — Lit Light' }

export default function PertamaKaliPage({
  searchParams,
}: {
  searchParams: Promise<{ terima?: string; galat?: string }>
}) {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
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
