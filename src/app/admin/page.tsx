import { connection } from 'next/server'

// Area pengurus sengaja memblokir & dirender per permintaan: nonce CSP tidak kompatibel dengan shell statis.
export const instant = false

export default async function AdminHome() {
  await connection() // dirender dinamis per permintaan agar nonce CSP terpasang
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Area pengurus</h1>
      <p>Masuk akan tersedia setelah autentikasi dipasang.</p>
    </main>
  )
}
