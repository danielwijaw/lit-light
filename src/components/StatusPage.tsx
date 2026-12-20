import { LampMark } from './PublicHeader'

/** Kerangka halaman keadaan khusus (tidak ditemukan, galat, offline): lambang, kode, judul, penjelasan, tindakan. */
export function StatusPage({
  code,
  title,
  children,
  actions,
}: {
  code?: string
  title: string
  children: React.ReactNode
  actions: React.ReactNode
}) {
  return (
    <main className="flex flex-col items-center gap-[1.1111rem] px-[1.1111rem] py-[3rem] text-center">
      <LampMark size={72} />
      {code && <p className="num text-px34 text-primary">{code}</p>}
      <h1 className="text-px28 font-extrabold leading-tight">{title}</h1>
      <p className="text-muted">{children}</p>
      <div className="mt-1 flex w-full flex-col gap-3">{actions}</div>
    </main>
  )
}
