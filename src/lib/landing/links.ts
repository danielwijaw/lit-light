/**
 * Semua tautan keluar landing page di satu tempat. Demo dan domain landing sudah sungguhan (Vercel);
 * ganti di sini bila pindah domain.
 */
export const GITHUB_URL = 'https://github.com/danielwijaw/lit-light'
export const DEMO_URL = 'https://lit-light-demo.vercel.app'
export const CONTACT_URL = 'https://daniel.directory'
export const SUPPORT_URL = 'https://trakteer.id/danielwijaw'
export const LICENSE_URL = `${GITHUB_URL}/blob/main/LICENSE`
export const INSTALL_URL = `${GITHUB_URL}/blob/main/docs/install.md`
export const CONTRIBUTING_URL = `${GITHUB_URL}/blob/main/CONTRIBUTING.md`
export const ISSUES_URL = `${GITHUB_URL}/issues`

export const SITE_FALLBACK_URL = 'https://lit-light.vercel.app'

/** URL situs promo (canonical, OG, tautan yang dikirim ke pendeta). */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  return (env.NEXT_PUBLIC_APP_URL?.trim() || SITE_FALLBACK_URL).replace(/\/+$/, '')
}

/** Tombol "Kirim ke Pendeta": membuka WhatsApp dengan pesan siap kirim, tanpa nomor tujuan dan tanpa data pengguna. */
export function sendToPastorUrl(site: string): string {
  const text = `Shalom Pak/Bu, saya menemukan Lit Light, aplikasi gereja gratis dan open source: isi sekali tiap minggu, langsung jadi situs, warta, teks WhatsApp, dan slide. Boleh dilihat dulu? ${site}`
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}
