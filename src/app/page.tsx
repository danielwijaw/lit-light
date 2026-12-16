import { Suspense } from 'react'
import { HomeContent } from '@/components/HomeContent'

export default function Home() {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <HomeContent />
    </Suspense>
  )
}
