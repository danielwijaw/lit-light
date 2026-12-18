import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'

type P = { params: Promise<{ id: string }> }

/** Alamat lama /ajukan/<id> (tautan yang sudah dibagikan) → halaman satu layar. */
export default function AjukanLamaPage(props: P) {
  return (
    <Suspense fallback={<p className="px-6 py-16">Memuat…</p>}>
      <Resolved {...props} />
    </Suspense>
  )
}

async function Resolved({ params }: P): Promise<React.ReactElement> {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  return redirect(`/ajukan?jenis=${id}`)
}
