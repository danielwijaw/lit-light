import { redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { getChurchProfile } from '@/lib/data/church'
import { getEnv } from '@/lib/env'
import { signOutAction } from './masuk/actions'

// Area pengurus sengaja memblokir & dirender per permintaan: nonce CSP tidak kompatibel dengan shell statis.
export const instant = false

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

export default async function AdminHome() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const church = await getChurchProfile()
  const mock = getEnv().USE_MOCK_DATA

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      {mock && (
        <p role="note" className="rounded-xl bg-accent/20 p-4">
          <strong>Mode demo</strong> — semua data di sini fiktif dan disimpan di memori.
        </p>
      )}
      <h1 className="text-2xl font-semibold text-primary">Shalom, {session.user.name}</h1>

      {church ? (
        <section aria-labelledby="gereja" className="flex flex-col gap-2">
          <h2 id="gereja" className="text-xl font-semibold">
            {church.name}
          </h2>
          <p>{church.tagline}</p>
          <ul className="mt-2 flex flex-col gap-1">
            {church.serviceTimes.map((t) => (
              <li key={`${t.dayOfWeek}-${t.startTime}`}>
                {DAYS[t.dayOfWeek]}, {t.startTime.replace(':', '.')} — {t.label}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p>Belum ada data gereja. Jalankan wizard awal atau isi data demo.</p>
      )}

      <form action={signOutAction}>
        <button type="submit" className="min-h-12 rounded-xl border border-primary px-6">
          Keluar
        </button>
      </form>
    </main>
  )
}
