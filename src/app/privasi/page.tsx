import { Suspense } from 'react'
import { PrivasiContent } from '@/components/PrivasiContent'

export const metadata = { title: 'Kebijakan Privasi — Lit Light' }

export default function PrivasiPage() {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <PrivasiContent />
    </Suspense>
  )
}
