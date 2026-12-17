import { Suspense } from 'react'
import { PengumumanContent } from '@/components/PengumumanContent'

export const metadata = { title: 'Pengumuman — Lit Light' }

export default function PengumumanPage() {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <PengumumanContent />
    </Suspense>
  )
}
