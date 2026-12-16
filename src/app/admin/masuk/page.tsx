import { getEnv } from '@/lib/env'
import { DEMO_ADMIN } from '@/lib/mock/fixtures'
import { signInAction } from './actions'

// Dirender per permintaan (nonce CSP + searchParams).
export const instant = false

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const { galat } = await searchParams
  const mock = getEnv().USE_MOCK_DATA

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Masuk pengurus</h1>

      {mock && (
        <p role="note" className="rounded-xl bg-accent/20 p-4 text-base">
          <strong>Mode demo</strong> — data fiktif. Masuk dengan <code>{DEMO_ADMIN.email}</code> dan
          kata sandi <code>{DEMO_ADMIN.password}</code>.
        </p>
      )}

      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          Email atau kata sandi belum tepat. Silakan coba lagi.
        </p>
      )}

      <form action={signInAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          Email
          <input
            name="email"
            type="email"
            autoComplete="username"
            required
            maxLength={254}
            className="min-h-12 rounded-xl border border-primary/40 bg-white px-4"
          />
        </label>
        <label className="flex flex-col gap-1">
          Kata sandi
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={200}
            className="min-h-12 rounded-xl border border-primary/40 bg-white px-4"
          />
        </label>
        <button
          type="submit"
          className="min-h-12 rounded-xl bg-primary px-6 font-semibold text-white"
        >
          Masuk
        </button>
      </form>
    </main>
  )
}
