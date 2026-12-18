import { verifyMfaAction } from '../actions'

export const instant = false

export default async function VerifikasiPage({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const { galat } = await searchParams
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Kode verifikasi</h1>
      <p>
        Buka aplikasi autentikator di HP Anda, lalu masukkan kode 6 angka. Kode cadangan juga bisa
        dipakai.
      </p>
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          Kode belum tepat. Silakan coba lagi.
        </p>
      )}
      <form action={verifyMfaAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          Kode
          <input
            name="code"
            autoComplete="one-time-code"
            required
            maxLength={20}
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
