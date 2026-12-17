import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { RenunganDetail } from '@/components/RenunganContent'

export default function RenunganItemPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <Resolved params={params} />
    </Suspense>
  )
}

async function Resolved({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  return <RenunganDetail id={id} />
}
