import { Suspense } from 'react'
import { MintaDidoakanContent } from '@/components/MintaDidoakanContent'

export const metadata = { title: 'Minta didoakan — Lit Light' }

type Q = { terima?: string; galat?: string }

export default function DoaPage({ searchParams }: { searchParams: Promise<Q> }) {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <Resolved searchParams={searchParams} />
    </Suspense>
  )
}

async function Resolved({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams
  return <MintaDidoakanContent terima={q.terima === '1'} galat={q.galat} />
}
