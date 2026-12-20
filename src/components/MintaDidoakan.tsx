import { PageIntro } from './PageHeader'
import { BTN_PRIMARY, CARD, PAGE } from './ui'

const GALAT: Record<string, string> = {
  isian: 'Isian belum lengkap. Mohon tulis permohonan dan centang persetujuan.',
  layanan: 'Layanan ini belum aktif. Silakan coba lagi nanti.',
  ramai: 'Sedang banyak permohonan masuk. Mohon coba lagi sebentar lagi.',
}
const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

/** Formulir "Minta didoakan" (docs/spec.md §4.12). Aksi lewat props agar mudah dites. */
export function MintaDidoakan(props: {
  terima: boolean
  galat?: string
  action: (formData: FormData) => void | Promise<void>
}) {
  const { terima, galat, action } = props
  return (
    <main className={PAGE}>
      <PageIntro title="Minta didoakan">
        Tulis pokok doa Anda. Hanya pengurus doa yang membacanya; tidak ditampilkan di situs.
      </PageIntro>
      {terima ? (
        <p role="status" className={CARD}>
          Terima kasih. Permohonan Anda sudah kami terima dan akan kami doakan.
        </p>
      ) : (
        <form action={action} className="flex flex-col gap-4">
          {galat && (
            <p role="alert" className="rounded-xl bg-red-100 p-3 text-red-900">
              {GALAT[galat] ?? 'Terjadi kesalahan.'}
            </p>
          )}
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Pokok doa</span>
            <textarea name="body" required maxLength={1000} rows={6} className={`${input} py-3`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Nama (opsional, boleh dikosongkan)</span>
            <input name="name" maxLength={60} autoComplete="given-name" className={input} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Nomor WhatsApp (hanya bila ingin dihubungi)</span>
            <input name="wa" type="tel" maxLength={25} autoComplete="tel" className={input} />
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="shareInBulletin" className="mt-1 size-6" />
            <span>Boleh dimasukkan ke pokok doa warta, tanpa nama dan tanpa detail pribadi.</span>
          </label>
          {/* Honeypot: disembunyikan dari manusia dan pembaca layar */}
          <div aria-hidden="true" className="absolute -left-[9999px]">
            <label>
              Jangan diisi
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="consent" required className="mt-1 size-6" />
            <span>
              Saya setuju permohonan ini disimpan dan dibaca pengurus doa, lalu dihapus otomatis
              paling lama 12 bulan (90 hari setelah ditutup).
            </span>
          </label>
          <button type="submit" className={`${BTN_PRIMARY} self-start`}>
            Kirim permohonan
          </button>
        </form>
      )}
    </main>
  )
}
