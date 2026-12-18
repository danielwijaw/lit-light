import Link from 'next/link'

/** Header halaman dalam (kanvas PertamaKali/Keuangan/Pengajuan): tombol kembali + nama gereja atau judul. */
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
      <Link
        href={href}
        className="press-sm flex min-h-[48px] items-center gap-3 text-px16 font-extrabold"
      >
        <span aria-hidden="true" className="text-px22">
          ‹
        </span>
        {title}
      </Link>
      {children}
    </header>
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
