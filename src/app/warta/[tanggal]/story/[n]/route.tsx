import { loadWarta } from '@/lib/data/warta'
import { storyImage } from '@/lib/weeks/image'

/** Gambar story 9:16 untuk slide ke-n warta minggu itu. Hanya isi terbit; dibuat saat diminta. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ tanggal: string; n: string }> },
) {
  const { tanggal, n } = await params
  const warta = /^\d{4}-\d{2}-\d{2}$/.test(tanggal) ? await loadWarta(tanggal) : null
  const i = /^\d{1,2}$/.test(n) ? Number(n) - 1 : -1
  // Tanggal yang bukan Senin jatuh ke warta terbaru di loadWarta; di sini harus persis minggunya.
  if (!warta || warta.startsOn !== tanggal || i < 0 || i >= warta.pages.length)
    return new Response('Tidak ditemukan', { status: 404 })
  return storyImage(warta.pages[i], i, warta.pages.length, {
    churchName: warta.church.name,
    startsOn: warta.startsOn,
    theme: warta.church.theme,
  })
}
