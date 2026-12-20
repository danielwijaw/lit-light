'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { applyOp, blocksFromForm, looseBlocks, MAX_BLOCKS, parseBlocks } from '@/blocks/registry'
import { isTemplateId, TEMPLATES } from '@/blocks/templates'
import { authorize, ForbiddenError } from '@/lib/auth/authorize'
import { managedBranchId } from '@/lib/auth/branch'
import type { Permission } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getGrants } from '@/lib/data/grants'
import {
  createPage,
  deletePage,
  getPage,
  publishPage,
  savePageDraft,
  unpublishPage,
} from '@/lib/data/pages'
import { pickedFile, uploadImage } from '@/lib/media/upload'
import { slugify, slugSchema } from '@/lib/pages/slug'

const LIST = '/admin/halaman'

async function guard(permission: Permission, branchId: string | null, back: string) {
  try {
    await authorize(permission, branchId)
  } catch (e) {
    if (e instanceof ForbiddenError) redirect(`${back}?galat=izin`)
    throw e
  }
}

/** Buang cache publik yang memuat halaman ini dan menu (beranda ikut memuat menu). */
function refresh(slug: string) {
  updateTag(`page:${slug}`)
  updateTag('menu')
  updateTag('home')
}

const createSchema = z.object({
  title: z.string().trim().min(1).max(100),
  template: z.string().refine(isTemplateId),
  slug: z.string().trim().max(40),
  scope: z.enum(['church', 'branch']),
})

export async function createPageAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const parsed = createSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) redirect(`${LIST}/baru?galat=isian`)
  const template = TEMPLATES[parsed.data.template as keyof typeof TEMPLATES]
  const slug = slugSchema.safeParse(parsed.data.slug || slugify(parsed.data.title) || template.slug)
  if (!slug.success) redirect(`${LIST}/baru?galat=alamat`)

  const own = await managedBranchId(await getGrants(session.user.id))
  const branchId = parsed.data.scope === 'church' ? null : own
  if (parsed.data.scope === 'branch' && !own) redirect(`${LIST}/baru?galat=izin`)
  await guard('page.edit', branchId, LIST)

  const id = await createPage({
    branchId,
    slug: slug.data,
    title: parsed.data.title,
    template: parsed.data.template,
    blocks: template.blocks(),
  })
  if (id === 'slug_taken') redirect(`${LIST}/baru?galat=alamat`)
  await recordAudit({
    actorUserId: session.user.id,
    action: 'page.created',
    targetType: 'page',
    targetId: id,
    branchId,
  })
  redirect(`${LIST}/${id}`)
}

const titleSchema = z.string().trim().min(1).max(100)
const orderSchema = z.coerce.number().int().min(0).max(99).catch(0)

/** Simpan draf, jalankan operasi blok (tambah/pindah/hapus), terbitkan, batal terbit, atau hapus halaman. */
export async function savePageAction(formData: FormData) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect(`${LIST}?galat=isian`)
  const page = await getPage(id.data)
  if (!page) redirect(`${LIST}?galat=isian`)
  const back = `${LIST}/${page.id}`

  // intent asing dianggap "simpan" (tidak pernah menghapus/menerbitkan secara tak sengaja)
  const intent =
    (['publish', 'unpublish', 'delete'] as const).find((x) => x === formData.get('intent')) ??
    'save'
  const op = String(formData.get('op') ?? '').slice(0, 40)
  const title = titleSchema.safeParse(formData.get('title'))
  // judul kosong tidak boleh menghalangi operasi blok, batal terbit, atau hapus
  if (!title.success && !op && (intent === 'save' || intent === 'publish'))
    redirect(`${back}?galat=isian`)

  const needsPublish = intent === 'publish' || intent === 'unpublish' || intent === 'delete'
  await guard(needsPublish ? 'page.publish' : 'page.edit', page.branchId, back)

  if (intent === 'delete') {
    await deletePage(page.id)
    if (page.published) refresh(page.slug)
    await recordAudit({
      actorUserId: session.user.id,
      action: 'page.deleted',
      targetType: 'page',
      targetId: page.id,
      branchId: page.branchId,
    })
    redirect(`${LIST}?ok=dihapus`)
  }
  if (intent === 'unpublish') {
    await unpublishPage(page.id)
    refresh(page.slug)
    await recordAudit({
      actorUserId: session.user.id,
      action: 'page.unpublished',
      targetType: 'page',
      targetId: page.id,
      branchId: page.branchId,
    })
    redirect(`${back}?ok=dibatalkan`)
  }

  // Foto baru dari blok Foto atau Orang: diunggah dulu, lalu id dan ukurannya ikut sebagai isian blok.
  let uploadError: string | null = null
  const count = Math.min(Number(formData.get('count')) || 0, MAX_BLOCKS)
  for (let i = 0; i < count; i++) {
    const file = pickedFile(formData.get(`b${i}_file`))
    const type = formData.get(`b${i}_type`)
    if (!file || (type !== 'photo' && type !== 'person')) continue
    const r = await uploadImage(file, 'photo', session.user.id)
    if (!r.ok) uploadError = r.error
    else {
      // Blok Foto menyimpan `mediaId`; blok Orang menyimpan fotonya sebagai `photoMediaId`.
      const k = type === 'photo' ? '' : 'photo'
      const name = (f: string) => `b${i}_${k ? k + f[0].toUpperCase() + f.slice(1) : f}`
      formData.set(name('mediaId'), r.id)
      formData.set(name('width'), String(r.width))
      formData.set(name('height'), String(r.height))
    }
  }
  const { blocks: fromForm } = blocksFromForm(formData)
  const blocks = op ? applyOp(looseBlocks(fromForm), op) : fromForm
  await savePageDraft(page.id, {
    title: title.success ? title.data : page.title,
    blocks,
    showInMenu: formData.get('showInMenu') === 'on',
    menuOrder: orderSchema.parse(formData.get('menuOrder')),
  })

  if (intent === 'publish') {
    // terbit memakai validasi ketat: draf sudah tersimpan, tetapi bagian yang belum lengkap menahan penerbitan
    const strict = parseBlocks(blocks)
    if (strict.length !== blocks.length) redirect(`${back}?galat=lengkap`)
    await publishPage(page.id, strict)
    refresh(page.slug)
    await recordAudit({
      actorUserId: session.user.id,
      action: 'page.published',
      targetType: 'page',
      targetId: page.id,
      branchId: page.branchId,
    })
    redirect(`${back}?ok=terbit`)
  }

  if (!op) {
    await recordAudit({
      actorUserId: session.user.id,
      action: 'page.draft_saved',
      targetType: 'page',
      targetId: page.id,
      branchId: page.branchId,
    })
  }
  // bagian yang sedang disunting tetap terpilih: pilih (`pick:i`), tambah (bagian baru), atau pilihan sebelumnya
  const picked = op.startsWith('pick:') ? Number(op.slice(5)) : Number(formData.get('bagian'))
  const sel = op.startsWith('add:') ? blocks.length - 1 : picked
  const keep = Number.isInteger(sel) && sel >= 0 ? `&bagian=${sel}` : ''
  if (uploadError) redirect(`${back}?galat=foto-${uploadError}${keep}`)
  redirect(`${back}?ok=draf${keep}`)
}
