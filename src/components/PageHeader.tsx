import Link from 'next/link'

/**
 * Header halaman ALUR (form, bacaan satu artikel): tombol kembali + judul. Halaman jelajah (warta, kalender, …)
 * memakai `PublicHeader`. Aturannya: bila jemaat sedang mengisi atau membaca satu hal, fokus dan satu jalan kembali.
 */
export function PageHeader({
  title,
  href = '/',
  children,
}: {
  title: string
  href?: string
  children?: React.ReactNode
}) {
  return (
    <header className="flex items-center justify-between gap-3 px-[1.1111rem] py-[0.7778rem]">
      <Link href={href} className="press-sm flex min-h-[48px] items-center gap-[0.5556rem]">
        <span
          aria-hidden="true"
          className="flex h-[48px] w-[48px] items-center justify-center rounded-[0.7778rem] bg-soft text-px22 text-on-soft"
        >
          ‹
        </span>
        <span className="text-px16 font-extrabold leading-tight">
          <span className="sr-only">Kembali ke </span>
          {title}
        </span>
      </Link>
      {children}
    </header>
  )
}

/** Judul halaman jelajah: satu `<h1>` dan satu kalimat pengantar, di bawah `PublicHeader`. */
export function PageIntro({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-[0.3333rem]">
      <h1 className="text-px30 font-extrabold leading-[1.2]">{title}</h1>
      {children && <p className="text-muted">{children}</p>}
    </div>
  )
}

/** Chip pilihan tanpa JavaScript: kotak centang asli disembunyikan secara visual, chip mengikuti `peer-checked`. */
export function ChipCheckbox({
  name,
  value,
  label,
}: {
  name: string
  value: string
  label: string
}) {
  return (
    <label className="press-sm relative">
      <input type="checkbox" name={name} value={value} className="peer sr-only" />
      <span className="flex min-h-[48px] items-center rounded-full border-2 border-line bg-white px-[0.7778rem] text-px15 font-semibold peer-checked:border-primary peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
        {label}
      </span>
    </label>
  )
}
