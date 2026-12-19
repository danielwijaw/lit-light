import { Suspense } from 'react'
import { PrivasiContent } from '@/components/PrivasiContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Kebijakan Privasi — Lit Light' }

export default function PrivasiPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PrivasiContent />
    </Suspense>
  )
}
