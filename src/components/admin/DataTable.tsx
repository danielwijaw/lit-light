import type { ReactNode } from 'react'

export type Column<T> = {
  key: string
  header: string
  cell: (row: T) => ReactNode
  align?: 'right'
  /** Kolom utama: di layar sempit jadi judul kartu (tanpa label). */
  primary?: boolean
  /** Lebar kolom di tabel (kelas Tailwind), mis. `w-32`. */
  width?: string
}

/**
 * Tabel data seragam. Layar lebar: tabel sungguhan (header lengket di dalam panel, baris disorot saat diarahkan).
 * Layar sempit: tiap baris menjadi kartu dengan label di kiri nilai. Selalu ada `caption` untuk pembaca layar.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  empty,
}: {
  caption: string
  columns: Column<T>[]
  rows: readonly T[]
  rowKey: (row: T) => string
  empty?: ReactNode
}) {
  if (rows.length === 0 && empty) return <>{empty}</>
  return (
    <table className="w-full border-collapse text-left md:table">
      <caption className="sr-only">{caption}</caption>
      <thead className="hidden bg-card md:table-header-group">
        <tr>
          {columns.map((c) => (
            <th
              key={c.key}
              scope="col"
              className={`border-b border-line px-5 py-3 text-px13 font-bold uppercase tracking-wide text-muted ${
                c.align === 'right' ? 'text-right' : ''
              } ${c.width ?? ''}`}
            >
              {c.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="block md:table-row-group">
        {rows.map((row) => (
          <tr
            key={rowKey(row)}
            className="block border-b border-line px-5 py-3 last:border-b-0 hover:bg-card/60 md:table-row md:p-0"
          >
            {columns.map((c) => (
              <td
                key={c.key}
                className={`flex items-baseline justify-between gap-4 py-1 md:table-cell md:border-b md:border-line md:px-5 md:py-3 md:align-middle ${
                  c.align === 'right' ? 'md:text-right' : ''
                } ${c.primary ? 'font-semibold md:w-2/5' : ''}`}
              >
                {!c.primary && (
                  <span className="text-px13 font-bold uppercase tracking-wide text-muted md:hidden">
                    {c.header}
                  </span>
                )}
                <span className="min-w-0 md:contents">{c.cell(row)}</span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
