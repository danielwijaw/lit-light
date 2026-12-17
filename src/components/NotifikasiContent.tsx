import Link from 'next/link'
import { connection } from 'next/server'
import { getChurchProfile } from '@/lib/data/church'
import { pushConfig } from '@/lib/push/send'
import { PushSettings } from './PushSettings'

/** Murni presentasi (sinkron). `publicKey` kosong = push belum diaktifkan di server. */
export function NotifikasiView({
  churchName,
  publicKey,
}: {
  churchName: string
  publicKey: string | null
}) {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8">
      <header>
        <Link href="/" className="inline-flex min-h-12 items-center font-semibold text-primary">
          {churchName}
        </Link>
        <h1 className="text-3xl font-bold">Notifikasi & pasang aplikasi</h1>
        <p>
          Terima renungan pagi dan pengumuman penting di HP. Tanpa akun, tanpa nama; tidak ada
          notifikasi antara pukul 21.00 dan 05.00, dan tidak pernah tentang persembahan.
        </p>
      </header>
      {publicKey ? (
        <PushSettings publicKey={publicKey} />
      ) : (
        <p className="rounded-2xl bg-card p-4">Notifikasi belum diaktifkan oleh pengurus gereja.</p>
      )}
      <section className="rounded-2xl bg-card p-4">
        <h2 className="text-xl font-semibold">Pasang di layar utama</h2>
        <p>
          Android/Chrome: menu ⋮ → &ldquo;Instal aplikasi&rdquo;. iPhone: tombol Bagikan →
          &ldquo;Tambah ke Layar Utama&rdquo;.
        </p>
      </section>
    </main>
  )
}

export async function NotifikasiContent() {
  await connection()
  const church = await getChurchProfile()
  return (
    <NotifikasiView
      churchName={church?.name ?? 'Lit Light'}
      publicKey={pushConfig()?.publicKey ?? null}
    />
  )
}
