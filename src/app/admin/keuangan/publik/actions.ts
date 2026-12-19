'use server'

import { redirect } from 'next/navigation'
import { updateTag } from 'next/cache'
import { z } from 'zod'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import type { Permission } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { isClosed, listCategories, listTransactions } from '@/lib/data/finance'
import { getGrants } from '@/lib/data/grants'
import {
  createProposal,
  decideProposal,
  decideQris,
  listSummaries,
  proposeQris,
  publishSummary,
  setVisibility,
  unpublishSummary,
} from '@/lib/data/giving'
import { monthReport } from '@/lib/finance/report'
import { monthSchema } from '@/lib/finance/schema'
import { parseQris } from '@/lib/giving/qris'
import {
  channelFromForm,
  publishInputSchema,
  summaryPhotoSchema,
  VISIBILITIES,
  type SummaryPhoto,
} from '@/lib/giving/schema'
import { pickedFile, uploadImage } from '@/lib/media/upload'
import { notifyStaff } from '@/lib/notifications/notify'

const BASE = '/admin/keuangan/publik'
const go = (q = '') => `${BASE}${q ? `?${q}` : ''}`

async function gate(permission: Permission) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const branchId = await managedBranchId(await getGrants(session.user.id))
  if (!branchId) redirect(go('galat=izin'))
  try {
    await authorize(permission, branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(go('galat=izin'))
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
) => recordAudit({ actorUserId: userId, action, targetType: 'giving', targetId, branchId, details })

export async function setVisibilityAction(formData: FormData) {
  const { userId, branchId } = await gate('giving.edit')
  const v = z.enum(VISIBILITIES).safeParse(formData.get('visibility'))
  if (!v.success) redirect(go('galat=isian'))
  await setVisibility(branchId, v.data)
  updateTag('giving')
  await audit(userId, branchId, 'giving.visibility_changed', null, { visibility: v.data })
  redirect(go('ok=tampil'))
}

/** Terbitkan ringkasan bulan yang sudah ditutup. Hanya total per kategori; tanpa keterangan transaksi. */
export async function publishSummaryAction(formData: FormData) {
  const { userId, branchId } = await gate('finance.publish')
  const parsed = publishInputSchema.safeParse({
    month: formData.get('bulan'),
    stories: String(formData.get('stories') ?? ''),
  })
  if (!parsed.success) redirect(go('galat=isian'))
  const { month, stories } = parsed.data
  const file = pickedFile(formData.get('photoFile'))
  const alt = String(formData.get('photoAlt') ?? '').trim()
  if (file && !alt) redirect(go('galat=fotoalt')) // sebelum menerbitkan apa pun
  if (!(await isClosed(branchId, month))) redirect(go('galat=belumtutup'))
  const [cats, txns] = await Promise.all([
    listCategories(branchId),
    listTransactions(branchId, month),
  ])
  const rep = monthReport(0, 0, txns, cats)
  // Foto: berkas baru menggantikan; "buang" melepas; selain itu foto bulan itu (bila ada) dipertahankan.
  const old = (await listSummaries(branchId, 120)).find((s) => s.period === month)
  let photo: SummaryPhoto | null =
    formData.get('photoRemove') === 'on' ? null : (old?.photo ?? null)
  let uploadError: string | null = null
  if (file) {
    const r = await uploadImage(file, 'photo', userId)
    if (r.ok)
      photo = summaryPhotoSchema.parse({ mediaId: r.id, width: r.width, height: r.height, alt })
    else uploadError = r.error
  }
  await publishSummary(
    branchId,
    month,
    {
      masuk: rep.masuk,
      keluar: rep.keluar,
      masukByCategory: rep.byCategory.masuk.map((c) => ({ name: c.name, total: c.total })),
      keluarByCategory: rep.byCategory.keluar.map((c) => ({ name: c.name, total: c.total })),
    },
    stories,
    userId,
    photo,
  )
  updateTag('giving')
  await audit(userId, branchId, 'finance.summary_published', null, {
    month,
    stories: stories.length,
    photo: photo !== null,
  })
  redirect(uploadError ? go(`galat=foto-${uploadError}`) : go('ok=terbit'))
}

export async function unpublishSummaryAction(formData: FormData) {
  const { userId, branchId } = await gate('finance.publish')
  const m = monthSchema.safeParse(formData.get('bulan'))
  if (!m.success) redirect(go('galat=isian'))
  if (!(await unpublishSummary(branchId, m.data))) redirect(go('galat=isian'))
  updateTag('giving')
  await audit(userId, branchId, 'finance.summary_unpublished', null, { month: m.data })
  redirect(go())
}

/** Ajukan tambah/ganti/hapus rekening. Belum tampil di publik sampai admin lain menyetujui. */
export async function proposeChannelAction(formData: FormData) {
  const { userId, branchId } = await gate('giving.edit')
  const action = z.enum(['add', 'replace', 'remove']).safeParse(formData.get('aksi'))
  if (!action.success) redirect(go('galat=isian'))
  const id = z.uuid().safeParse(formData.get('id'))
  const channelId = id.success ? id.data : null
  let input = null
  if (action.data !== 'remove') {
    const parsed = channelFromForm(formData)
    if (!parsed.success) redirect(go('galat=isian'))
    input = parsed.data
  }
  if (action.data !== 'add' && !channelId) redirect(go('galat=isian'))
  const r = await createProposal(branchId, { action: action.data, channelId, input }, userId)
  if (r !== 'ok') redirect(go('galat=isian'))
  await audit(userId, branchId, 'giving.channel_proposed', channelId, { change: action.data })
  await notifyStaff({ kind: 'usulan_rekening', branchId, exceptUserId: userId })
  redirect(go('ok=ajukan'))
}

/** Setujui/tolak usulan rekening: hanya `giving.approve` dan bukan pengaju. */
export async function decideChannelAction(formData: FormData) {
  const { userId, branchId } = await gate('giving.approve')
  const id = z.uuid().safeParse(formData.get('id'))
  const decision = z.enum(['setuju', 'tolak']).safeParse(formData.get('keputusan'))
  if (!id.success || !decision.success) redirect(go('galat=isian'))
  const r = await decideProposal(branchId, id.data, decision.data, userId)
  if (r === 'self') redirect(go('galat=sendiri'))
  if (r !== 'ok') redirect(go('galat=isian'))
  updateTag('giving')
  await audit(
    userId,
    branchId,
    decision.data === 'setuju' ? 'giving.channel_approved' : 'giving.channel_rejected',
    id.data,
  )
  redirect(go(`ok=${decision.data}`))
}

/** Ajukan QRIS dari teks isi QR (atau hapus). Dibaca dan diperiksa server; belum tampil sampai admin lain menyetujui. */
export async function proposeQrisAction(formData: FormData) {
  const { userId, branchId } = await gate('giving.edit')
  const remove = formData.get('aksi') === 'remove'
  let qris = null
  if (!remove) {
    const parsed = parseQris(String(formData.get('payload') ?? ''))
    if (!parsed.ok) redirect(go(`galat=qris_${parsed.reason}`))
    qris = parsed.qris
  }
  if ((await proposeQris(branchId, qris, userId)) !== 'ok') redirect(go('galat=isian'))
  await audit(userId, branchId, 'giving.qris_proposed', null, { change: remove ? 'remove' : 'set' })
  await notifyStaff({ kind: 'usulan_qris', branchId, exceptUserId: userId })
  redirect(go('ok=ajukan'))
}

export async function decideQrisAction(formData: FormData) {
  const { userId, branchId } = await gate('giving.approve')
  const id = z.uuid().safeParse(formData.get('id'))
  const decision = z.enum(['setuju', 'tolak']).safeParse(formData.get('keputusan'))
  if (!id.success || !decision.success) redirect(go('galat=isian'))
  const r = await decideQris(branchId, id.data, decision.data, userId)
  if (r === 'self') redirect(go('galat=sendiri'))
  if (r !== 'ok') redirect(go('galat=isian'))
  updateTag('giving')
  await audit(
    userId,
    branchId,
    decision.data === 'setuju' ? 'giving.qris_approved' : 'giving.qris_rejected',
    id.data,
  )
  redirect(go(`ok=${decision.data}`))
}
