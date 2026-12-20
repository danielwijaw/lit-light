import { notFound } from 'next/navigation'

// Tujuan penulisan ulang proxy untuk semua rute lain di mode LANDING_ONLY: memicu 404 sungguhan, yang dirender
// `app/not-found.tsx` (cabang mode landing = papan nomor lagu, tanpa data gereja).
// Halaman ini sengaja selalu 404, jadi tak ada yang bisa divalidasi sebagai navigasi instan.
export const instant = false

export default function Page() {
  notFound()
}
