import { connection } from 'next/server'
import { getSiteChrome } from '@/lib/data/site'
import { pushConfig } from '@/lib/push/send'
import { PageIntro } from './PageHeader'
import { PublicHeader } from './PublicHeader'
import { PushSettings } from './PushSettings'
import { CARD, H2, PAGE } from './ui'

/** Murni presentasi (sinkron). `publicKey` kosong = push belum diaktifkan di server. */
export function NotifikasiView({ publicKey }: { publicKey: string | null }) {
  return (
    <main className={PAGE}>
      <PageIntro title="Notifikasi & pasang aplikasi">
        Terima renungan pagi dan pengumuman penting di HP. Tanpa akun, tanpa nama; tidak ada
        notifikasi antara pukul 21.00 dan 05.00, dan tidak pernah tentang persembahan.
      </PageIntro>
      {publicKey ? (
        <PushSettings publicKey={publicKey} />
      ) : (
        <p className={CARD}>Notifikasi belum diaktifkan oleh pengurus gereja.</p>
      )}
      <section className={`${CARD} flex flex-col gap-1`}>
        <h2 className={H2}>Pasang di layar utama</h2>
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
  const site = await getSiteChrome()
  return (
    <>
      <PublicHeader {...site} />
      <NotifikasiView publicKey={pushConfig()?.publicKey ?? null} />
    </>
  )
}
