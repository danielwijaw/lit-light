import { z } from 'zod'
import { ymd } from '@/lib/ministry/schema'

export const KINDS = ['masuk', 'keluar'] as const
export type Kind = (typeof KINDS)[number]
export const KIND_LABELS: Record<Kind, string> = { masuk: 'Pemasukan', keluar: 'Pengeluaran' }

export const MAX_AMOUNT = 100_000_000_000

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)

/** "1.500.000" / "Rp 1500000" → 1500000; selain angka bulat positif → ditolak. */
export const amountSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/^rp\.?\s*/i, '').replace(/[.\s]/g, ''))
  .pipe(z.string().regex(/^\d{1,12}$/))
  .transform(Number)
  .refine((n) => n > 0 && n <= MAX_AMOUNT, 'nominal di luar batas')

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  kind: z.enum(KINDS),
})
export type CategoryInput = z.infer<typeof categoryInputSchema>

export const transactionInputSchema = z.object({
  categoryId: z.uuid(),
  occurredOn: ymd,
  amount: amountSchema,
  note: z.string().trim().max(200),
})
export type TransactionInput = z.infer<typeof transactionInputSchema>

export const transactionFromForm = (fd: FormData) =>
  transactionInputSchema.safeParse({
    categoryId: fd.get('categoryId'),
    occurredOn: fd.get('occurredOn'),
    amount: String(fd.get('amount') ?? ''),
    note: String(fd.get('note') ?? ''),
  })

/** Saldo awal boleh nol atau negatif (kas minus); input teks seperti nominal, dengan tanda minus opsional. */
export const openingSchema = z.object({
  balance: z
    .string()
    .trim()
    .transform((v) => v.replace(/^(-?)\s*rp\.?\s*/i, '$1').replace(/[.\s]/g, ''))
    .pipe(z.string().regex(/^-?\d{1,12}$/))
    .transform(Number)
    .refine((n) => Math.abs(n) <= MAX_AMOUNT),
  month: monthSchema,
})

export const rupiah = (n: number) => `${n < 0 ? '-' : ''}Rp ${Math.abs(n).toLocaleString('id-ID')}`

/** Rupiah ringkas untuk angka besar di kartu laporan: "Rp48,6 jt", "Rp1,2 mi", "Rp500 rb". */
export function rupiahRingkas(n: number): string {
  const abs = Math.abs(n)
  const fmt = (v: number) => v.toLocaleString('id-ID', { maximumFractionDigits: 1 })
  const sign = n < 0 ? '-' : ''
  if (abs >= 1e9) return `${sign}Rp${fmt(abs / 1e9)} mi`
  if (abs >= 1e6) return `${sign}Rp${fmt(abs / 1e6)} jt`
  if (abs >= 1e3) return `${sign}Rp${fmt(abs / 1e3)} rb`
  return rupiah(n)
}

/** Bulan sebelumnya/berikutnya dari "YYYY-MM". */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return d.toISOString().slice(0, 7)
}
export const monthOf = (date: string) => date.slice(0, 7)
export const monthLabel = (month: string) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(
    new Date(`${month}-01T00:00:00Z`),
  )
