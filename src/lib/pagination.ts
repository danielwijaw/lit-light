export const DEFAULT_PER_PAGE = 20

/** Potong daftar menjadi satu halaman (nomor dari query, dijepit ke 1..total). Untuk daftar kecil yang sudah dimuat seluruhnya. */
export function paginate<T>(
  items: readonly T[],
  rawPage: string | undefined,
  perPage = DEFAULT_PER_PAGE,
) {
  const total = Math.max(1, Math.ceil(items.length / perPage))
  const n = Number.parseInt(rawPage ?? '', 10)
  const page = Number.isFinite(n) ? Math.min(Math.max(n, 1), total) : 1
  const from = (page - 1) * perPage
  return {
    rows: items.slice(from, from + perPage),
    page,
    pages: total,
    count: items.length,
    from: items.length === 0 ? 0 : from + 1,
    to: Math.min(from + perPage, items.length),
    perPage,
  }
}
export type Paged = Omit<ReturnType<typeof paginate>, 'rows'>

/** Nomor yang ditampilkan: 1 … (sekitar halaman ini) … terakhir; `null` = titik-titik. */
export function pageWindow(page: number, pages: number): (number | null)[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages))
  const out: (number | null)[] = []
  let prev = 0
  for (const n of [...keep].sort((a, b) => a - b)) {
    if (n - prev > 1) out.push(null)
    out.push(n)
    prev = n
  }
  return out
}
