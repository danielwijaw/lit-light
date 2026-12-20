import Image from 'next/image'

/** Tangkapan layar NYATA dari aplikasi mode demo (scripts/landing-shots.ts), bukan tiruan. */
export const SHOTS = {
  beranda: {
    src: '/landing/hp-beranda.webp',
    w: 780,
    h: 1800,
    alt: 'Beranda Minggu Ini di ponsel: tanggal, tema, jam ibadah, daftar lagu, dan tombol petunjuk arah',
  },
  pertamaKali: {
    src: '/landing/hp-pertama-kali.webp',
    w: 780,
    h: 1800,
    alt: 'Halaman Pertama kali datang di ponsel: jawaban soal pakaian, lama ibadah, anak, dan parkir',
  },
  warta: { src: '/landing/hp-warta.webp', w: 780, h: 1800, alt: 'Warta mingguan di ponsel' },
  kartuAyat: {
    src: '/landing/kartu-ayat.webp',
    w: 540,
    h: 960,
    alt: 'Kartu ayat 9:16 untuk story dengan kutipan ayat dan nama gereja',
  },
  tayang: {
    src: '/landing/layar-tayang.webp',
    w: 1200,
    h: 675,
    alt: 'Slide mode tayang untuk proyektor: tanggal Minggu dan nama gereja',
  },
  admin: {
    src: '/landing/admin-minggu.webp',
    w: 1400,
    h: 875,
    alt: 'Layar Siapkan Minggu untuk pengurus, dengan teks WhatsApp yang sudah tersusun dan enam langkah pengisian',
  },
} as const

type Key = keyof typeof SHOTS

export function Shot({
  name,
  className = '',
  sizes,
  priority = false,
}: {
  name: Key
  className?: string
  sizes: string
  priority?: boolean
}) {
  const s = SHOTS[name]
  return (
    <Image
      src={s.src}
      width={s.w}
      height={s.h}
      alt={s.alt}
      sizes={sizes}
      priority={priority}
      className={className}
    />
  )
}

/** Bingkai ponsel sederhana; `crop` memotong tinggi supaya hanya bagian atas yang tampak. */
export function Phone({
  name,
  crop = '',
  className = '',
  sizes,
  priority,
}: {
  name: Key
  crop?: string
  className?: string
  sizes: string
  priority?: boolean
}) {
  return (
    <div
      className={`overflow-hidden rounded-[2rem] border-[6px] border-ink bg-white shadow-[0_24px_48px_-24px_rgb(0_0_0/0.5)] ${className}`}
    >
      <div className={`overflow-hidden ${crop}`}>
        <Shot name={name} sizes={sizes} priority={priority} className="h-auto w-full" />
      </div>
    </div>
  )
}
