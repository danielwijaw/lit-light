'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import type { Permission } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import {
  addTransaction,
  closeMonth,
  createCategory,
  deleteTransaction,
  reopenMonth,
  saveOpening,
  seedCategories,
  setCategoryActive,
} from '@/lib/data/finance'
import { getGrants } from '@/lib/data/grants'
import {
  categoryInputSchema,
  monthOf,
  monthSchema,
  openingSchema,
  transactionFromForm,
} from '@/lib/finance/schema'
import { jakartaDate } from '@/lib/weeks/content'

const BASE = '/admin/keuangan'
const month = (fd: FormData) => {
  const m = monthSchema.safeParse(fd.get('bulan'))
  return m.success ? m.data : null
}
const back = (m: string | null, q = '') =>
  `${BASE}${m ? `?bulan=${m}` : '?'}${q ? `${m ? '&' : ''}${q}` : ''}`

async function gate(permission: Permission, m: string | null) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const branchId = await managedBranchId(await getGrants(session.user.id))
  if (!branchId) redirect(back(m, 'galat=izin'))
  try {
    await authorize(permission, branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(back(m, 'galat=izin'))
    throw e
  }
  return { userId: session.user.id, branchId }
}

const audit = (
  userId: string,
  branchId: string,
  action: string,
  targetId: string | null,
  details: Record<string, string | number | boolean> = {},
) =>
  recordAudit({ actorUserId: userId, action, targetType: 'finance', targetId, branchId, details })

/** Catat transaksi. Audit memuat kategori, bulan, dan nominal; keterangan bebas tidak ikut. */
export async function addTransactionAction(formData: FormData) {
  const m = month(formData)
  const { userId, branchId } = await gate('finance.write', m)
  const parsed = transactionFromForm(formData)
  if (!parsed.success) redirect(back(m, 'galat=isian'))
  const r = await addTransaction(branchId, parsed.data, userId)
  const here = monthOf(parsed.data.occurredOn)
  if (r !== 'ok')
    redirect(
      back(
        here,
        `galat=${r === 'closed' ? 'tutup' : r === 'before_opening' ? 'awal' : 'kategori'}`,
      ),
    )
  await audit(userId, branchId, 'finance.transaction_added', parsed.data.categoryId, {
    month: here,
    amount: parsed.data.amount,
  })
  redirect(back(here))
}

export async function deleteTransactionAction(formData: FormData) {
  const m = month(formData)
  const { userId, branchId } = await gate('finance.write', m)
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect(back(m, 'galat=isian'))
  const r = await deleteTransaction(branchId, id.data)
  if (r === 'closed') redirect(back(m, 'galat=tutup'))
  if (r !== 'ok') redirect(back(m, 'galat=isian'))
  await audit(userId, branchId, 'finance.transaction_deleted', id.data, m ? { month: m } : {})
  redirect(back(m))
}

export async function createCategoryAction(formData: FormData) {
  const m = month(formData)
  const { userId, branchId } = await gate('finance.write', m)
  const parsed = categoryInputSchema.safeParse({
    name: formData.get('name'),
    kind: formData.get('kind'),
  })
  if (!parsed.success) redirect(back(m, 'galat=isian'))
  if ((await createCategory(branchId, parsed.data)) === 'exists') redirect(back(m, 'galat=ada'))
  await audit(userId, branchId, 'finance.category_created', null, { kind: parsed.data.kind })
  redirect(back(m))
}

export async function toggleCategoryAction(formData: FormData) {
  const m = month(formData)
  const { userId, branchId } = await gate('finance.write', m)
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect(back(m, 'galat=isian'))
  const active = formData.get('active') === '1'
  if (!(await setCategoryActive(branchId, id.data, active))) redirect(back(m, 'galat=isian'))
  await audit(userId, branchId, 'finance.category_toggled', id.data, { active })
  redirect(back(m))
}

export async function seedCategoriesAction(formData: FormData) {
  const m = month(formData)
  const { userId, branchId } = await gate('finance.write', m)
  const added = await seedCategories(branchId)
  await audit(userId, branchId, 'finance.category_seeded', null, { added })
  redirect(back(m))
}

export async function saveOpeningAction(formData: FormData) {
  const m = month(formData)
  const { userId, branchId } = await gate('finance.write', m)
  const parsed = openingSchema.safeParse({
    balance: String(formData.get('balance') ?? ''),
    month: formData.get('awal'),
  })
  if (!parsed.success) redirect(back(m, 'galat=isian'))
  const r = await saveOpening(branchId, parsed.data.balance, parsed.data.month)
  if (r !== 'ok') redirect(back(m, `galat=${r === 'closed' ? 'tutup' : 'sebelum'}`))
  await audit(userId, branchId, 'finance.opening_saved', null, { month: parsed.data.month })
  redirect(back(parsed.data.month))
}

export async function closeMonthAction(formData: FormData) {
  const m = month(formData)
  const { userId, branchId } = await gate('finance.write', m)
  if (!m) redirect(back(null, 'galat=isian'))
  const r = await closeMonth(branchId, m, userId, jakartaDate(new Date()).slice(0, 7))
  if (r !== 'ok')
    redirect(
      back(
        m,
        `galat=${r === 'already' ? 'tutup' : r === 'future' ? 'belum' : r === 'prev_open' ? 'urut' : 'awal'}`,
      ),
    )
  await audit(userId, branchId, 'finance.month_closed', null, { month: m })
  redirect(back(m, 'ok=tutup'))
}

/** Buka kembali bulan terakhir yang ditutup: hanya pemegang `giving.approve` (admin), bukan bendahara sendiri. */
export async function reopenMonthAction(formData: FormData) {
  const m = month(formData)
  const { userId, branchId } = await gate('giving.approve', m)
  if (!m) redirect(back(null, 'galat=isian'))
  const r = await reopenMonth(branchId, m)
  if (r !== 'ok') redirect(back(m, 'galat=urutbuka'))
  await audit(userId, branchId, 'finance.month_reopened', null, { month: m })
  redirect(back(m))
}
