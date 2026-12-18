import { ChurchLogo } from './PublicHeader'

export const LOGO_GALAT: Record<string, string> = {
  'logo-format': 'Logo ditolak: pakai foto JPEG, PNG, atau WebP yang utuh (SVG tidak diterima).',
  'logo-ukuran': 'Logo ditolak: ukuran berkas maksimal 5 MB.',
  'logo-penyimpanan':
    'Penyimpanan berkas belum disiapkan, jadi logo belum bisa diunggah. Isian lain sudah tersimpan.',
}

/** Isian logo untuk formulir profil dan wizard awal: pilih berkas baru atau kembali ke lambang pelita. */
export function LogoField({ mediaId }: { mediaId: string | null }) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-2xl bg-card p-4">
      <legend className="px-1 font-semibold">Logo gereja</legend>
      <div className="flex items-center gap-4">
        <ChurchLogo mediaId={mediaId} size={64} />
        <label className="flex flex-1 flex-col gap-1 text-sm text-muted">
          Ganti logo (JPEG, PNG, atau WebP, maksimal 5 MB)
          <input
            type="file"
            name="logo"
            accept="image/jpeg,image/png,image/webp"
            className="min-h-12 rounded-xl border border-primary/40 bg-white px-3 py-2 text-base text-ink"
          />
        </label>
      </div>
      {mediaId && (
        <label className="flex min-h-12 items-center gap-3">
          <input type="checkbox" name="logoRemove" className="size-6" />
          Pakai lambang pelita bawaan
        </label>
      )}
    </fieldset>
  )
}
