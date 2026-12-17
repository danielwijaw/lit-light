import { INTERESTS, INTEREST_LABELS } from '@/lib/guests/schema'
import type { Welcome } from '@/lib/guests/welcome'

const ROWS: [keyof Welcome, string][] = [
  ['style', 'Seperti apa ibadahnya'],
  ['duration', 'Berapa lama'],
  ['dress', 'Pakaian'],
  ['language', 'Bahasa'],
  ['kids', 'Anak-anak'],
  ['access', 'Parkir dan akses'],
  ['whenArrive', 'Saat Anda tiba'],
]

const GALAT: Record<string, string> = {
  isian: 'Mohon isi nama panggilan, periksa nomor WhatsApp, dan centang persetujuan.',
  ramai: 'Sedang ramai. Silakan coba lagi sebentar lagi.',
  layanan: 'Kartu tamu belum tersedia.',
}

const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

/** Halaman "Pertama kali datang" + kartu tamu (docs/spec.md §4.11). Aksi diberikan lewat props agar mudah dites. */
export function PertamaKali(props: {
  churchName: string
  welcome: Welcome
  terima: boolean
  galat?: string
  action: (formData: FormData) => void | Promise<void>
}) {
  const { churchName, welcome, terima, galat, action } = props
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-8">
      <header>
        <p className="font-semibold text-primary">{churchName}</p>
        <h1 className="text-3xl font-bold">Baru pertama kali datang?</h1>
        <p>Selamat datang. Ini yang bisa Anda harapkan.</p>
      </header>

      <dl className="flex flex-col gap-4">
        {ROWS.filter(([key]) => welcome[key]).map(([key, label]) => (
          <div key={key} className="rounded-xl bg-card p-4">
            <dt className="font-semibold text-primary">{label}</dt>
            <dd>{welcome[key]}</dd>
          </div>
        ))}
      </dl>

      {welcome.waContact && (
        <a
          href={`https://wa.me/${welcome.waContact}`}
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center self-start rounded-xl bg-primary px-6 text-on-primary"
        >
          Tanya penyambut lewat WhatsApp
        </a>
      )}

      <section
        id="kartu-tamu"
        aria-labelledby="kartu"
        className="flex flex-col gap-4 rounded-2xl bg-board p-5 text-on-board"
      >
        <h2 id="kartu" className="text-2xl font-bold">
          Kartu tamu
        </h2>
        {terima ? (
          <p role="status" className="text-lg">
            Terima kasih sudah datang. Kami senang bertemu Anda. Pengurus akan menyapa bila Anda
            berkenan dihubungi.
          </p>
        ) : (
          <form action={action} className="flex flex-col gap-4 text-ink">
            <p className="text-on-board">
              Boleh diisi seperlunya. Semua kolom selain nama panggilan bersifat opsional.
            </p>
            {galat && (
              <p role="alert" className="rounded-xl bg-red-100 p-3 text-red-900">
                {GALAT[galat] ?? 'Terjadi kesalahan.'}
              </p>
            )}
            <label className="flex flex-col gap-1 text-on-board">
              <span className="font-semibold">Nama panggilan</span>
              <input
                name="nickname"
                required
                maxLength={60}
                autoComplete="given-name"
                className={`${input} text-ink`}
              />
            </label>
            <label className="flex flex-col gap-1 text-on-board">
              <span className="font-semibold">Nomor WhatsApp (opsional)</span>
              <input
                name="wa"
                type="tel"
                maxLength={25}
                autoComplete="tel"
                className={`${input} text-ink`}
              />
            </label>
            <label className="flex flex-col gap-1 text-on-board">
              <span className="font-semibold">Datang dengan siapa (opsional)</span>
              <input name="companions" maxLength={100} className={`${input} text-ink`} />
            </label>
            <fieldset className="flex flex-col gap-2 text-on-board">
              <legend className="font-semibold">Saya tertarik</legend>
              {INTERESTS.map((i) => (
                <label key={i} className="flex min-h-12 items-center gap-3">
                  <input type="checkbox" name="interests" value={i} className="size-6" />
                  {INTEREST_LABELS[i]}
                </label>
              ))}
            </fieldset>
            {/* Honeypot: disembunyikan dari manusia dan pembaca layar */}
            <div aria-hidden="true" className="absolute -left-[9999px]">
              <label>
                Jangan diisi
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <label className="flex items-start gap-3 text-on-board">
              <input type="checkbox" name="consent" required className="mt-1 size-6" />
              <span>
                Saya setuju data ini disimpan pengurus gereja untuk menyapa saya, dan dihapus
                otomatis setelah 12 bulan.
              </span>
            </label>
            <button
              type="submit"
              className="min-h-12 self-start rounded-xl bg-accent px-6 font-semibold text-ink"
            >
              Kirim kartu tamu
            </button>
          </form>
        )}
      </section>
    </main>
  )
}
