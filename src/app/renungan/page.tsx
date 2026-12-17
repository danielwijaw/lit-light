import { Suspense } from 'react'
import { RenunganList } from '@/components/RenunganContent'

export const metadata = { title: 'Renungan — Lit Light' }

export default function RenunganPage() {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <RenunganList />
    </Suspense>
  )
}
