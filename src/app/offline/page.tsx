import Link from 'next/link'

export const metadata = { title: 'Sedang offline — Lit Light', robots: { index: false } }

/** Dipasang service worker saat halaman yang diminta tak ada di cache dan jaringan putus (D-76). Statis, tanpa data. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-6 py-24 text-center">
      <h1 className="text-2xl font-semibold text-primary">Sedang offline</h1>
      <p className="text-lg">
        Halaman ini belum tersimpan di HP Anda dan sinyal sedang tidak ada. Coba lagi saat sinyal
        kembali. Halaman yang pernah Anda buka (beranda, kalender, warta, renungan) tetap bisa
        dibaca.
      </p>
      <Link className="underline" href="/">
        Ke beranda
      </Link>
    </main>
  )
}
