import type { Kind } from './schema'

export type Txn = {
  id: string
  categoryId: string
  occurredOn: string
  amount: number
  note: string
}
export type Cat = { id: string; name: string; kind: Kind }
export type CategoryTotal = { categoryId: string; name: string; total: number }
export type MonthReport = {
  opening: number
  closing: number
  masuk: number
  keluar: number
  byCategory: { masuk: CategoryTotal[]; keluar: CategoryTotal[] }
}

/**
 * Laporan satu bulan. `before` = jumlah bersih semua transaksi sebelum bulan itu (setelah saldo awal),
 * `txns` = transaksi bulan itu. Fungsi murni supaya mudah dites.
 */
export function monthReport(
  opening: number,
  before: number,
  txns: Txn[],
  cats: Cat[],
): MonthReport {
  const kindOf = new Map(cats.map((c) => [c.id, c]))
  const totals = new Map<string, number>()
  let masuk = 0
  let keluar = 0
  for (const t of txns) {
    const c = kindOf.get(t.categoryId)
    if (!c) continue
    totals.set(c.id, (totals.get(c.id) ?? 0) + t.amount)
    if (c.kind === 'masuk') masuk += t.amount
    else keluar += t.amount
  }
  const rows = (kind: Kind): CategoryTotal[] =>
    cats
      .filter((c) => c.kind === kind && totals.has(c.id))
      .map((c) => ({ categoryId: c.id, name: c.name, total: totals.get(c.id)! }))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
  const start = opening + before
  return {
    opening: start,
    closing: start + masuk - keluar,
    masuk,
    keluar,
    byCategory: { masuk: rows('masuk'), keluar: rows('keluar') },
  }
}

/** Sel CSV: lindungi dari injeksi rumus (=, +, -, @) dan kutip bila perlu. */
export function csvCell(v: string | number): string {
  let s = String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(rows: (string | number)[][]): string {
  return `${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`
}
