/** Identitas situs palsu untuk tes yang memakai `PublicHeader`/`PublicFooter` tanpa data sungguhan. */
export const fakeSite = {
  churchName: 'GKI Contoh',
  hasChurch: true,
  tagline: 'Pelita kecil',
  city: 'Kota Contoh',
  address: 'Jl. Contoh No. 1',
  officeHours: 'Senin–Jumat',
  officeWa: '6281234567890',
  logoMediaId: null,
  menu: [],
  branches: [] as { id: string; name: string; address: string; mapsUrl: string }[],
}
