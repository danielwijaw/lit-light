import { INTERESTS, INTEREST_CHIPS } from '@/lib/guests/schema'
import type { Welcome } from '@/lib/guests/welcome'
import { ChipCheckbox, PageHeader } from './PageHeader'

const GALAT: Record<string, string> = {
  isian: 'Mohon isi nama panggilan, periksa nomor WhatsApp, dan centang persetujuan.',
  ramai: 'Sedang ramai. Silakan coba lagi sebentar lagi.',
  layanan: 'Kartu tamu belum tersedia.',
}

const input =
  'mt-1.5 min-h-[52px] w-full rounded-xl border-2 border-line bg-white px-[0.7778rem] py-3 text-px17 font-normal'

/** Lima tanya-jawab kanvas; jawaban kosong dilewati. Lama ibadah digabung ke jawaban pertama. */
function questions(w: Welcome): [string, string][] {
  const rows: [string, string | undefined][] = [
    ['Seperti apa ibadahnya?', [w.style, w.duration].filter(Boolean).join(' ')],
    ['Pakai baju apa?', w.dress],
    ['Bagaimana dengan anak?', w.kids],
    ['Parkir dan akses', w.access],
    ['Perlu memberi persembahan?', w.giving],
  ]
  return rows.filter((r): r is [string, string] => Boolean(r[1]))
}

/** Halaman "Pertama kali datang" + kartu tamu (docs/spec.md §4.11). Aksi diberikan lewat props agar mudah dites. */
export function PertamaKali(props: {
  churchName: string
  greeterName?: string
  welcome: Welcome
  terima: boolean
  galat?: string
  action: (formData: FormData) => void | Promise<void>
}) {
  const { churchName, greeterName, welcome, terima, galat, action } = props
  return (
    <main className="mx-auto flex max-w-[26.6667rem] flex-col pb-8 text-base">
      <PageHeader title={churchName} />
      <section className="stagger flex flex-col gap-2.5 px-[1.1111rem] pt-2">
        <h1 className="text-px30 font-extrabold leading-[1.2]">
          Senang sekali Bapak/Ibu mau datang
        </h1>
        <p className="text-muted">
          Berikut gambaran Minggu pagi di sini, supaya tidak ada yang bikin canggung.
        </p>
      </section>

      {welcome.photo && (
        <figure className="px-[1.1111rem] pt-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- sudah WebP dan diperkecil di server */}
          <img
            src={`/media/${welcome.photo.mediaId}`}
            alt={welcome.photo.alt}
            width={welcome.photo.width}
            height={welcome.photo.height}
            loading="lazy"
            decoding="async"
            className="h-auto w-full rounded-[1.2222rem]"
          />
        </figure>
      )}

      <dl className="px-[1.1111rem] pt-2">
        {questions(welcome).map(([q, a]) => (
          <div key={q} className="border-b border-line py-4 last:border-0">
            <dt className="text-px17 font-bold">{q}</dt>
            <dd className="text-px16 text-muted">{a}</dd>
          </div>
        ))}
      </dl>

      <section
        id="kartu-tamu"
        aria-labelledby="kartu"
        className="mx-[0.7778rem] mt-5 flex flex-col gap-3.5 rounded-[1.2222rem] bg-card px-[1rem] py-[1.2222rem]"
      >
        <div>
          <h2 id="kartu" className="text-px22 font-extrabold">
            Mau kami sapa?
          </h2>
          <p className="mt-1 text-px16 text-muted">
            Isi seperlunya saja. Semua boleh dikosongkan kecuali nama panggilan.
          </p>
        </div>
        {terima ? (
          <p role="status" className="text-px17">
            Terima kasih sudah datang. Kami senang bertemu Anda. Pengurus akan menyapa bila Anda
            berkenan dihubungi.
          </p>
        ) : (
          <form action={action} className="flex flex-col gap-3.5">
            {galat && (
              <p role="alert" className="rounded-xl bg-red-100 p-3 text-red-900">
                {GALAT[galat] ?? 'Terjadi kesalahan.'}
              </p>
            )}
            <label className="text-px16 font-bold">
              Nama panggilan
              <input
                name="nickname"
                required
                maxLength={60}
                autoComplete="given-name"
                className={input}
              />
            </label>
            <label className="text-px16 font-bold">
              Nomor WhatsApp
              <input
                name="wa"
                type="tel"
                maxLength={25}
                autoComplete="tel"
                placeholder="Kalau ingin dihubungi"
                className={input}
              />
            </label>
            <fieldset>
              <legend className="mb-2 text-px16 font-bold">Saya tertarik dengan</legend>
              <div className="flex flex-wrap gap-2">
                {INTERESTS.map((i) => (
                  <ChipCheckbox key={i} name="interests" value={i} label={INTEREST_CHIPS[i]} />
                ))}
              </div>
            </fieldset>
            {/* Honeypot: disembunyikan dari manusia dan pembaca layar */}
            <div aria-hidden="true" className="absolute -left-[9999px]">
              <label>
                Jangan diisi
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <label className="flex min-h-[48px] items-start gap-3 text-px15 text-muted">
              <input type="checkbox" name="consent" required className="mt-0.5 size-6 shrink-0" />
              <span>
                Saya setuju data ini dipakai pengurus untuk menyapa saya. Dihapus otomatis bila
                tidak dipakai dalam 12 bulan.
              </span>
            </label>
            <button
              type="submit"
              className="press min-h-[52px] w-full rounded-[0.7778rem] bg-primary text-px17 font-bold text-on-primary"
            >
              Kirim ke penyambut
            </button>
          </form>
        )}
      </section>

      {welcome.waContact && (
        <p className="mx-[1.1111rem] mt-[1rem] text-px15 text-muted">
          Lebih suka langsung? Chat penyambut kami{greeterName ? `, ${greeterName},` : ''} di{' '}
          <a
            href={`https://wa.me/${welcome.waContact}`}
            rel="noopener noreferrer"
            className="inline-block py-3 font-bold text-primary underline"
          >
            WhatsApp
          </a>
          .
        </p>
      )}
    </main>
  )
}
