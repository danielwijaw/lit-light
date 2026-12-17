import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { monthReport, type Cat, type MonthReport, type Txn } from '@/lib/finance/report'
import {
  monthOf,
  shiftMonth,
  type CategoryInput,
  type Kind,
  type TransactionInput,
} from '@/lib/finance/schema'

export type Category = Cat & { active: boolean }
export type Settings = { openingBalance: number; openingMonth: string }

// Mode mock: di memori per cabang. Catatan transaksi tidak pernah di-log.
type MockTxn = Txn & { branchId: string; createdAt: number }
const cats: (Category & { branchId: string })[] = []
const txns: MockTxn[] = []
const settings = new Map<string, Settings>()
const closed = new Set<string>() // `${branchId}|${month}`

/** Hanya untuk tes. */
export function resetMockFinance() {
  cats.length = 0
  txns.length = 0
  settings.clear()
  closed.clear()
}

const isMock = () => getEnv().USE_MOCK_DATA
const DEFAULT_SETTINGS: Settings = { openingBalance: 0, openingMonth: '1970-01' }
const pub = (c: Category & { branchId: string }): Category => ({
  id: c.id,
  name: c.name,
  kind: c.kind,
  active: c.active,
})
const toTxn = (x: Record<string, unknown>): Txn => ({
  id: String(x.id),
  categoryId: String(x.category_id),
  occurredOn: String(x.occurred_on),
  amount: Number(x.amount),
  note: String(x.note),
})

export async function listCategories(branchId: string, onlyActive = false): Promise<Category[]> {
  if (isMock())
    return cats
      .filter((c) => c.branchId === branchId && (!onlyActive || c.active))
      .map(pub)
      .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name))
  const r = await getPool().query(
    `SELECT id, name, kind, active FROM finance_categories WHERE branch_id = $1 ${onlyActive ? 'AND active' : ''}
      ORDER BY kind, lower(name), id`,
    [branchId],
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    name: String(x.name),
    kind: String(x.kind) as Kind,
    active: x.active === true,
  }))
}

export async function createCategory(
  branchId: string,
  input: CategoryInput,
): Promise<'ok' | 'exists'> {
  if (isMock()) {
    if (
      cats.some(
        (c) =>
          c.branchId === branchId &&
          c.kind === input.kind &&
          c.name.toLowerCase() === input.name.toLowerCase(),
      )
    )
      return 'exists'
    cats.push({ id: randomUUID(), branchId, name: input.name, kind: input.kind, active: true })
    return 'ok'
  }
  const r = await getPool().query(
    `INSERT INTO finance_categories (branch_id, name, kind) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING id`,
    [branchId, input.name, input.kind],
  )
  return r.rows.length > 0 ? 'ok' : 'exists'
}

export async function setCategoryActive(
  branchId: string,
  id: string,
  active: boolean,
): Promise<boolean> {
  if (isMock()) {
    const c = cats.find((x) => x.id === id && x.branchId === branchId)
    if (!c) return false
    c.active = active
    return true
  }
  const r = await getPool().query(
    'UPDATE finance_categories SET active = $3 WHERE id = $1 AND branch_id = $2 RETURNING id',
    [id, branchId, active],
  )
  return r.rows.length > 0
}

/** Kategori awal yang umum (hanya yang belum ada). Mengembalikan jumlah yang ditambah. */
export async function seedCategories(branchId: string): Promise<number> {
  const base: CategoryInput[] = [
    { name: 'Persembahan Minggu', kind: 'masuk' },
    { name: 'Persembahan khusus', kind: 'masuk' },
    { name: 'Perpuluhan', kind: 'masuk' },
    { name: 'Gaji dan tunjangan pelayan', kind: 'keluar' },
    { name: 'Listrik, air, dan internet', kind: 'keluar' },
    { name: 'Perlengkapan ibadah', kind: 'keluar' },
    { name: 'Diakonia (bantuan jemaat)', kind: 'keluar' },
    { name: 'Pemeliharaan gedung', kind: 'keluar' },
  ]
  let n = 0
  for (const c of base) if ((await createCategory(branchId, c)) === 'ok') n++
  return n
}

export async function getSettings(branchId: string): Promise<Settings> {
  if (isMock()) return settings.get(branchId) ?? DEFAULT_SETTINGS
  const r = await getPool().query(
    'SELECT opening_balance, opening_month FROM finance_settings WHERE branch_id = $1',
    [branchId],
  )
  const x = r.rows[0]
  return x
    ? { openingBalance: Number(x.opening_balance), openingMonth: String(x.opening_month) }
    : DEFAULT_SETTINGS
}

export async function hasClosedPeriod(branchId: string): Promise<boolean> {
  if (isMock()) return [...closed].some((k) => k.startsWith(`${branchId}|`))
  const r = await getPool().query('SELECT 1 FROM finance_periods WHERE branch_id = $1 LIMIT 1', [
    branchId,
  ])
  return r.rows.length > 0
}

/** Saldo awal hanya bisa diubah selama belum ada bulan yang ditutup dan belum ada transaksi sebelum bulan awal. */
export async function saveOpening(
  branchId: string,
  balance: number,
  month: string,
): Promise<'ok' | 'closed' | 'has_earlier'> {
  if (await hasClosedPeriod(branchId)) return 'closed'
  if (isMock()) {
    if (txns.some((t) => t.branchId === branchId && monthOf(t.occurredOn) < month))
      return 'has_earlier'
    settings.set(branchId, { openingBalance: balance, openingMonth: month })
    return 'ok'
  }
  const pg = getPool()
  const earlier = await pg.query(
    `SELECT 1 FROM finance_transactions WHERE branch_id = $1 AND to_char(occurred_on, 'YYYY-MM') < $2 LIMIT 1`,
    [branchId, month],
  )
  if (earlier.rows.length > 0) return 'has_earlier'
  await pg.query(
    `INSERT INTO finance_settings (branch_id, opening_balance, opening_month) VALUES ($1, $2, $3)
     ON CONFLICT (branch_id) DO UPDATE SET opening_balance = EXCLUDED.opening_balance, opening_month = EXCLUDED.opening_month`,
    [branchId, balance, month],
  )
  return 'ok'
}

export async function isClosed(branchId: string, month: string): Promise<boolean> {
  if (isMock()) return closed.has(`${branchId}|${month}`)
  const r = await getPool().query(
    'SELECT 1 FROM finance_periods WHERE branch_id = $1 AND period = $2',
    [branchId, month],
  )
  return r.rows.length > 0
}

export async function listClosedMonths(branchId: string): Promise<string[]> {
  if (isMock())
    return [...closed]
      .filter((k) => k.startsWith(`${branchId}|`))
      .map((k) => k.split('|')[1])
      .sort()
  const r = await getPool().query(
    'SELECT period FROM finance_periods WHERE branch_id = $1 ORDER BY period',
    [branchId],
  )
  return r.rows.map((x) => String(x.period))
}

export async function listTransactions(branchId: string, month: string): Promise<Txn[]> {
  if (isMock())
    return txns
      .filter((t) => t.branchId === branchId && monthOf(t.occurredOn) === month)
      .sort((a, b) => a.occurredOn.localeCompare(b.occurredOn) || a.createdAt - b.createdAt)
      .map((t) => ({
        id: t.id,
        categoryId: t.categoryId,
        occurredOn: t.occurredOn,
        amount: t.amount,
        note: t.note,
      }))
  const r = await getPool().query(
    `SELECT id, category_id, occurred_on::text AS occurred_on, amount, note FROM finance_transactions
      WHERE branch_id = $1 AND to_char(occurred_on, 'YYYY-MM') = $2 ORDER BY occurred_on, created_at, id`,
    [branchId, month],
  )
  return r.rows.map(toTxn)
}

/** Jumlah bersih (masuk − keluar) transaksi dari bulan awal sampai sebelum `month`. */
export async function netBefore(branchId: string, month: string): Promise<number> {
  const { openingMonth } = await getSettings(branchId)
  if (isMock()) {
    const kind = new Map(cats.map((c) => [c.id, c.kind]))
    return txns
      .filter(
        (t) =>
          t.branchId === branchId &&
          monthOf(t.occurredOn) >= openingMonth &&
          monthOf(t.occurredOn) < month,
      )
      .reduce((s, t) => s + (kind.get(t.categoryId) === 'masuk' ? t.amount : -t.amount), 0)
  }
  const r = await getPool().query(
    `SELECT COALESCE(SUM(CASE WHEN c.kind = 'masuk' THEN t.amount ELSE -t.amount END), 0) AS net
       FROM finance_transactions t JOIN finance_categories c ON c.id = t.category_id
      WHERE t.branch_id = $1 AND to_char(t.occurred_on, 'YYYY-MM') >= $2 AND to_char(t.occurred_on, 'YYYY-MM') < $3`,
    [branchId, openingMonth, month],
  )
  return Number(r.rows[0].net)
}

export type AddResult = 'ok' | 'closed' | 'bad_category' | 'before_opening'

export async function addTransaction(
  branchId: string,
  input: TransactionInput,
  userId: string,
): Promise<AddResult> {
  const month = monthOf(input.occurredOn)
  const cat = (await listCategories(branchId, true)).find((c) => c.id === input.categoryId)
  if (!cat) return 'bad_category'
  if (month < (await getSettings(branchId)).openingMonth) return 'before_opening'
  if (await isClosed(branchId, month)) return 'closed'
  if (isMock()) {
    txns.push({
      id: randomUUID(),
      branchId,
      categoryId: input.categoryId,
      occurredOn: input.occurredOn,
      amount: input.amount,
      note: input.note,
      createdAt: Date.now(),
    })
    return 'ok'
  }
  await getPool().query(
    `INSERT INTO finance_transactions (branch_id, category_id, occurred_on, amount, note, created_by)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [branchId, input.categoryId, input.occurredOn, input.amount, input.note, userId],
  )
  return 'ok'
}

export async function deleteTransaction(
  branchId: string,
  id: string,
): Promise<'ok' | 'closed' | 'not_found'> {
  if (isMock()) {
    const i = txns.findIndex((t) => t.id === id && t.branchId === branchId)
    if (i < 0) return 'not_found'
    if (closed.has(`${branchId}|${monthOf(txns[i].occurredOn)}`)) return 'closed'
    txns.splice(i, 1)
    return 'ok'
  }
  const pg = getPool()
  const cur = await pg.query(
    `SELECT to_char(occurred_on, 'YYYY-MM') AS m FROM finance_transactions WHERE id = $1 AND branch_id = $2`,
    [id, branchId],
  )
  if (!cur.rows[0]) return 'not_found'
  if (await isClosed(branchId, String(cur.rows[0].m))) return 'closed'
  await pg.query('DELETE FROM finance_transactions WHERE id = $1 AND branch_id = $2', [
    id,
    branchId,
  ])
  return 'ok'
}

export type CloseResult = 'ok' | 'already' | 'future' | 'prev_open' | 'before_opening'

/** Tutup buku: berurutan dari bulan awal, tidak boleh bulan yang belum selesai (setelah bulan berjalan). */
export async function closeMonth(
  branchId: string,
  month: string,
  userId: string,
  currentMonth: string,
): Promise<CloseResult> {
  const { openingMonth } = await getSettings(branchId)
  if (month < openingMonth) return 'before_opening'
  if (month >= currentMonth) return 'future'
  if (await isClosed(branchId, month)) return 'already'
  if (month > openingMonth && !(await isClosed(branchId, shiftMonth(month, -1)))) return 'prev_open'
  if (isMock()) {
    closed.add(`${branchId}|${month}`)
    return 'ok'
  }
  await getPool().query(
    'INSERT INTO finance_periods (branch_id, period, closed_by) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
    [branchId, month, userId],
  )
  return 'ok'
}

/** Buka kembali hanya bulan tertutup yang paling akhir (agar saldo bulan sesudahnya tak berubah diam-diam). */
export async function reopenMonth(
  branchId: string,
  month: string,
): Promise<'ok' | 'not_closed' | 'later_closed'> {
  const all = await listClosedMonths(branchId)
  if (!all.includes(month)) return 'not_closed'
  if (all.some((m) => m > month)) return 'later_closed'
  if (isMock()) {
    closed.delete(`${branchId}|${month}`)
    return 'ok'
  }
  await getPool().query('DELETE FROM finance_periods WHERE branch_id = $1 AND period = $2', [
    branchId,
    month,
  ])
  return 'ok'
}

/** Laporan satu cabang untuk satu bulan (dipakai tampilan gabungan lintas cabang; hanya baca). */
export async function branchMonthReport(
  branchId: string,
  month: string,
): Promise<{ closed: boolean; report: MonthReport }> {
  const [cats, txns, before, settings, closed] = await Promise.all([
    listCategories(branchId),
    listTransactions(branchId, month),
    netBefore(branchId, month),
    getSettings(branchId),
    isClosed(branchId, month),
  ])
  // Sebelum bulan awal pencatatan cabang itu, saldo awalnya belum berlaku.
  if (month < settings.openingMonth) return { closed, report: monthReport(0, 0, [], cats) }
  return { closed, report: monthReport(settings.openingBalance, before, txns, cats) }
}
