import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { AjukanForm } from '@/components/AjukanContent'

export const metadata: Metadata = { title: 'Ajukan layanan — Lit Light', robots: { index: false } }

type P = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ galat?: string }>
}

export default function AjukanFormPage(props: P) {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <Resolved {...props} />
    </Suspense>
  )
}

async function Resolved({ params, searchParams }: P) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  return <AjukanForm id={id} galat={(await searchParams).galat} />
}
