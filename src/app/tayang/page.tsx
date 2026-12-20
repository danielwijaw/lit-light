import { Suspense } from 'react'
import { TayangContent } from '@/components/TayangContent'

export const metadata = { title: 'Tayang' }

export default function TayangPage() {
  return (
    <Suspense fallback={null}>
      <TayangContent />
    </Suspense>
  )
}
