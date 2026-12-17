import { Suspense } from 'react'
import { NotifikasiContent } from '@/components/NotifikasiContent'

export const metadata = { title: 'Notifikasi — Lit Light' }

export default function NotifikasiPage() {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <NotifikasiContent />
    </Suspense>
  )
}
