import { Suspense } from 'react'
import { KomselContent } from '@/components/KomselContent'

export const metadata = { title: 'Komsel — Lit Light' }

export default function KomselPage({
  searchParams,
}: {
  searchParams: Promise<{ cabang?: string; wilayah?: string; hari?: string }>
}) {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <KomselContent searchParams={searchParams} />
    </Suspense>
  )
}
