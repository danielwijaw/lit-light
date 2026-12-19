// Kerangka muat (skeleton): bentuk halaman yang akan datang, supaya jemaat tahu halaman sedang dimuat, bukan macet.
// Server Component murni; kilau hanya CSS (`.skeleton`, dihormati prefers-reduced-motion).

/** Satu balok kosong; ukuran lewat className (mis. `h-4 w-2/3`). */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton rounded-lg ${className}`} />
}

/** Pembungkus status untuk pembaca layar; isinya balok-balok dekoratif. */
function Status({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">Memuat…</span>
      {children}
    </div>
  )
}

/** Halaman umum: judul, kalimat pengantar, beberapa kartu. */
export function PageSkeleton() {
  return (
    <Status className="mx-auto flex max-w-3xl flex-col gap-5 px-6 py-10">
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-4/5" />
      <div className="mt-2 flex flex-col gap-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    </Status>
  )
}

/** Beranda: lebar kolom sama dengan beranda asli (header, papan, dua kartu) supaya tak melompat saat terisi. */
export function HomeSkeleton() {
  return (
    <Status className="home-frame mx-auto flex max-w-[26.6667rem] flex-col gap-4 px-[0.7778rem] py-4">
      <div className="flex items-center gap-3 px-[0.3333rem]">
        <Skeleton className="size-10 shrink-0" />
        <Skeleton className="h-5 w-1/2" />
      </div>
      <Skeleton className="h-64 w-full rounded-[1.2222rem]" />
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </Status>
  )
}

/** Daftar admin/antrean: judul + baris-baris. */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Status className="flex flex-col gap-3 p-6">
      <Skeleton className="h-8 w-1/3" />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </Status>
  )
}
