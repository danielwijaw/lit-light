import { Suspense } from 'react'
import { RenunganList } from '@/components/RenunganContent'
import { PageSkeleton } from '@/components/Skeleton'

export const metadata = { title: 'Renungan — Lit Light' }

export default function RenunganPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RenunganList />
    </Suspense>
  )
}
