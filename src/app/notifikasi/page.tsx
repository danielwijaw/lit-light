import { Suspense } from 'react'
import { NotifikasiContent } from '@/components/NotifikasiContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Notifikasi — Lit Light' }

export default function NotifikasiPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NotifikasiContent />
    </Suspense>
  )
}
