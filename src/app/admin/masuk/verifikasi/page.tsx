import { verifyMfaAction } from '../actions'
import { AuthShell, authButton, authInput } from '../AuthShell'

export const instant = false

export default async function VerifikasiPage({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const { galat } = await searchParams
  return (
    <AuthShell
      title="Kode verifikasi"
      subtitle="Buka aplikasi autentikator di HP Anda, lalu masukkan kode 6 angka. Kode cadangan juga bisa dipakai."
    >
      <form action={verifyMfaAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 font-semibold">
          Kode
          <input
            name="code"
            autoComplete="one-time-code"
            required
            maxLength={20}
            className={authInput}
          />
        </label>
        <button type="submit" className={authButton}>
          Masuk
        </button>
      </form>
      {galat && (
        <p
          role="alert"
          className="rounded-2xl bg-red-100 px-4 py-3.5 text-[0.8333rem] text-red-900"
        >
          Kode belum tepat. Silakan coba lagi.
        </p>
      )}
    </AuthShell>
  )
}
