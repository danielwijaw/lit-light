import { Suspense } from 'react'
import { PageContent } from '@/components/PageContent'

export default function SlugPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <Resolved params={params} />
    </Suspense>
  )
}

async function Resolved({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <PageContent slug={slug} />
}
