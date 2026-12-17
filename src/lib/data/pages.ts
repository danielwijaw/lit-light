import { randomUUID } from 'node:crypto'
import { looseBlocks, parseBlocks } from '@/blocks/registry'
import { TEMPLATES } from '@/blocks/templates'
import type { Block } from '@/blocks/types'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'

export type PageRecord = {
  id: string
  branchId: string | null
  slug: string
  title: string
  template: string
  draft: Block[] // longgar: boleh belum lengkap
  published: Block[] | null // ketat: sudah divalidasi saat terbit
  publishedTitle: string | null
  publishedAt: string | null
  showInMenu: boolean
  menuOrder: number
}
export type MenuItem = { slug: string; title: string }

// Mode mock: di memori, satu halaman demo "Tentang Kami" yang sudah terbit dan tampil di menu.
const mock = new Map<string, PageRecord>()
let seeded = false

function ensureSeed() {
  if (seeded) return
  seeded = true
  const t = TEMPLATES.tentang
  const blocks = parseBlocks(t.blocks())
  mock.set('00000000-0000-4000-8000-0000000000a1', {
    id: '00000000-0000-4000-8000-0000000000a1',
    branchId: null,
    slug: t.slug,
    title: t.title,
    template: 'tentang',
    draft: blocks,
    published: blocks,
    publishedTitle: t.title,
    publishedAt: new Date().toISOString(),
    showInMenu: true,
    menuOrder: 0,
  })
}

/** Hanya untuk tes. */
export function resetMockPages() {
  mock.clear()
  seeded = false
}

type Row = Record<string, unknown>
const toRecord = (r: Row): PageRecord => ({
  id: String(r.id),
  branchId: r.branch_id === null ? null : String(r.branch_id),
  slug: String(r.slug),
  title: String(r.title),
  template: String(r.template),
  draft: looseBlocks(r.draft),
  published: r.published ? parseBlocks(r.published) : null,
  publishedTitle: r.published_title ? String(r.published_title) : null,
  publishedAt: r.published_at ? new Date(r.published_at as string | Date).toISOString() : null,
  showInMenu: r.show_in_menu === true,
  menuOrder: Number(r.menu_order),
})

const COLUMNS =
  'id, branch_id, slug, title, template, draft, published, published_title, published_at, show_in_menu, menu_order'

/** Halaman milik cabang itu + halaman seluruh gereja, untuk pengurus. Pemanggil memeriksa izin per halaman. */
export async function listPages(branchId: string | null): Promise<PageRecord[]> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return [...mock.values()]
      .filter((p) => p.branchId === null || p.branchId === branchId)
      .sort((a, b) => a.title.localeCompare(b.title))
  }
  const r = await getPool().query(
    `SELECT ${COLUMNS} FROM pages WHERE branch_id IS NULL OR branch_id = $1 ORDER BY title, id`,
    [branchId],
  )
  return r.rows.map(toRecord)
}

export async function getPage(id: string): Promise<PageRecord | null> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return mock.get(id) ?? null
  }
  const r = await getPool().query(`SELECT ${COLUMNS} FROM pages WHERE id = $1`, [id])
  return r.rows[0] ? toRecord(r.rows[0]) : null
}

/** Halaman terbit untuk publik (snapshot). */
export async function getPublishedPage(
  slug: string,
): Promise<{ id: string; title: string; blocks: Block[] } | null> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const p = [...mock.values()].find((x) => x.slug === slug)
    return p?.published
      ? { id: p.id, title: p.publishedTitle ?? p.title, blocks: p.published }
      : null
  }
  const r = await getPool().query(
    `SELECT ${COLUMNS} FROM pages WHERE slug = $1 AND published IS NOT NULL`,
    [slug],
  )
  if (!r.rows[0]) return null
  const p = toRecord(r.rows[0])
  return { id: p.id, title: p.publishedTitle ?? p.title, blocks: p.published ?? [] }
}

/** Menu navigasi: halaman terbit yang ditandai "tampil di menu". */
export async function listMenu(): Promise<MenuItem[]> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return [...mock.values()]
      .filter((p) => p.published && p.showInMenu)
      .sort((a, b) => a.menuOrder - b.menuOrder || a.title.localeCompare(b.title))
      .map((p) => ({ slug: p.slug, title: p.publishedTitle ?? p.title }))
  }
  const r = await getPool().query(
    `SELECT slug, COALESCE(published_title, title) AS title FROM pages
      WHERE published IS NOT NULL AND show_in_menu ORDER BY menu_order, title, id`,
  )
  return r.rows.map((x) => ({ slug: String(x.slug), title: String(x.title) }))
}

export type NewPage = {
  branchId: string | null
  slug: string
  title: string
  template: string
  blocks: Block[]
}

/** `'slug_taken'` bila alamat sudah dipakai. */
export async function createPage(input: NewPage): Promise<string | 'slug_taken'> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    if ([...mock.values()].some((p) => p.slug === input.slug)) return 'slug_taken'
    const id = randomUUID()
    mock.set(id, {
      id,
      branchId: input.branchId,
      slug: input.slug,
      title: input.title,
      template: input.template,
      draft: input.blocks,
      published: null,
      publishedTitle: null,
      publishedAt: null,
      showInMenu: false,
      menuOrder: 0,
    })
    return id
  }
  const r = await getPool().query(
    `INSERT INTO pages (branch_id, slug, title, template, draft) VALUES ($1, $2, $3, $4, $5::jsonb)
     ON CONFLICT (slug) DO NOTHING RETURNING id`,
    [input.branchId, input.slug, input.title, input.template, JSON.stringify(input.blocks)],
  )
  return r.rows[0] ? String(r.rows[0].id) : 'slug_taken'
}

export type PageDraft = { title: string; blocks: Block[]; showInMenu: boolean; menuOrder: number }

export async function savePageDraft(id: string, d: PageDraft): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const p = mock.get(id)
    if (!p) return false
    Object.assign(p, {
      title: d.title,
      draft: d.blocks,
      showInMenu: d.showInMenu,
      menuOrder: d.menuOrder,
    })
    return true
  }
  const r = await getPool().query(
    `UPDATE pages SET title = $2, draft = $3::jsonb, show_in_menu = $4, menu_order = $5, updated_at = now()
      WHERE id = $1 RETURNING id`,
    [id, d.title, JSON.stringify(d.blocks), d.showInMenu, d.menuOrder],
  )
  return r.rows.length > 0
}

/** Salin draf (yang sudah divalidasi ketat oleh pemanggil) menjadi snapshot terbit. */
export async function publishPage(id: string, blocks: Block[]): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const p = mock.get(id)
    if (!p) return false
    Object.assign(p, {
      published: blocks,
      publishedTitle: p.title,
      publishedAt: new Date().toISOString(),
    })
    return true
  }
  const r = await getPool().query(
    `UPDATE pages SET published = $2::jsonb, published_title = title, published_at = now(), updated_at = now()
      WHERE id = $1 RETURNING id`,
    [id, JSON.stringify(blocks)],
  )
  return r.rows.length > 0
}

export async function unpublishPage(id: string): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    const p = mock.get(id)
    if (!p) return false
    Object.assign(p, { published: null, publishedTitle: null, publishedAt: null })
    return true
  }
  const r = await getPool().query(
    'UPDATE pages SET published = NULL, published_title = NULL, published_at = NULL, updated_at = now() WHERE id = $1 RETURNING id',
    [id],
  )
  return r.rows.length > 0
}

export async function deletePage(id: string): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    ensureSeed()
    return mock.delete(id)
  }
  const r = await getPool().query('DELETE FROM pages WHERE id = $1 RETURNING id', [id])
  return r.rows.length > 0
}
