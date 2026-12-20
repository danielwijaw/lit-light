/**
 * Bahasa tampilan tautan & tombol halaman publik (design.md §4b). Hanya empat jenis:
 * - BTN_PRIMARY: satu aksi utama per bagian (unduh, tonton, cetak, kirim).
 * - BTN_SECONDARY: aksi pendamping di samping/di bawah aksi utama.
 * - LINK / LINK_INLINE: tautan "lihat selengkapnya" (satu baris sendiri) / tautan di dalam kalimat; selalu bergaris bawah.
 * - NAV_LINK: daftar tautan navigasi (menu, footer): tanpa garis bawah, satu baris per tautan.
 * Kartu yang seluruhnya tautan memakai CARD_LINK (bukan tautan di judulnya saja).
 * Tombol = melakukan sesuatu; tautan = pindah tempat. Jangan membuat gaya tautan/tombol baru di komponen.
 */
const BTN =
  'press inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-[1.1111rem] text-center text-px16 font-bold'
export const BTN_PRIMARY = `${BTN} bg-primary text-on-primary`
export const BTN_SECONDARY = `${BTN} border-2 border-primary/40 text-primary`
export const LINK_INLINE = 'font-semibold text-primary underline underline-offset-4'
export const LINK = `inline-flex min-h-[48px] items-center ${LINK_INLINE}`
export const NAV_LINK = 'press-sm flex min-h-[48px] items-center rounded-xl font-semibold'

/** Tata letak halaman dalam: di bawah header yang sama, isi selalu selebar kolom ponsel. */
export const PAGE = 'flex flex-col gap-[1.3333rem] px-[1.1111rem] pb-[2rem] pt-[0.5556rem]'
export const CARD = 'rounded-2xl bg-card p-[1.1111rem]'
/** Kartu yang seluruhnya tautan: bingkai + latar berubah saat diarahkan, dan selalu ada ajakan "Baca …" agar jelas bisa ditekan. */
export const CARD_LINK = `${CARD} press flex flex-col gap-[0.2222rem] ring-2 ring-line hover:bg-soft hover:ring-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`
export const H2 = 'text-px20 font-extrabold leading-tight text-primary'
