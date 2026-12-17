import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { newBlock } from '@/blocks/registry'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

type Db = Awaited<ReturnType<typeof createMigratedTestDb>>
let db: Db
const PUSAT = DEMO_BRANCHES[0].id
const TIMUR = DEMO_BRANCHES[1].id
const blocks = () => [newBlock('text', { heading: 'H', body: 'B' }), newBlock('whatsapp')]

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  await db.pool.query('DELETE FROM churches')
  await db.pool.query('DELETE FROM pages')
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('halaman tambahan di Postgres sungguhan', () => {
  it('alur lengkap: buat, draf longgar, terbit ketat, menu, batal terbit, hapus', async () => {
    const p = await import('@/lib/data/pages')
    const id = await p.createPage({
      branchId: PUSAT,
      slug: 'natal',
      title: 'Natal',
      template: 'kosong',
      blocks: blocks(),
    })
    expect(id).not.toBe('slug_taken')
    expect(
      await p.createPage({
        branchId: TIMUR,
        slug: 'natal',
        title: 'Lain',
        template: 'kosong',
        blocks: [],
      }),
    ).toBe('slug_taken')

    // draf longgar menyimpan blok WhatsApp yang belum bernomor
    const rec = await p.getPage(id as string)
    expect(rec?.draft.map((b) => b.type)).toEqual(['text', 'whatsapp'])
    expect(rec?.published).toBeNull()
    expect(await p.getPublishedPage('natal')).toBeNull()

    const valid = [newBlock('text', { heading: 'H', body: 'B' })]
    expect(
      await p.savePageDraft(id as string, {
        title: 'Natal 2026',
        blocks: valid,
        showInMenu: true,
        menuOrder: 2,
      }),
    ).toBe(true)
    expect(await p.publishPage(id as string, valid)).toBe(true)
    await p.savePageDraft(id as string, {
      title: 'Berubah',
      blocks: [],
      showInMenu: true,
      menuOrder: 2,
    })
    const pub = await p.getPublishedPage('natal')
    expect(pub?.title).toBe('Natal 2026')
    expect(pub?.blocks).toHaveLength(1)
    expect(await p.listMenu()).toEqual([{ slug: 'natal', title: 'Natal 2026' }])

    expect((await p.listPages(PUSAT)).map((x) => x.slug)).toEqual(['natal'])
    expect(await p.listPages(TIMUR)).toEqual([])

    expect(await p.unpublishPage(id as string)).toBe(true)
    expect(await p.getPublishedPage('natal')).toBeNull()
    expect(await p.listMenu()).toEqual([])
    expect(await p.deletePage(id as string)).toBe(true)
    expect(await p.deletePage(id as string)).toBe(false)
  })
  it('basis data menolak slug tidak valid dan terbit tanpa waktu terbit', async () => {
    const ins = (slug: string) =>
      db.pool.query(
        `INSERT INTO pages (slug, title, template, draft) VALUES ($1, 't', 'kosong', '[]'::jsonb)`,
        [slug],
      )
    await expect(ins('Besar')).rejects.toThrow()
    await expect(ins('a--b')).rejects.toThrow()
    await expect(
      db.pool.query(
        `INSERT INTO pages (slug, title, template, draft, published) VALUES ('ok', 't', 'kosong', '[]'::jsonb, '[]'::jsonb)`,
      ),
    ).rejects.toThrow()
  })
  it('isi terbit yang rusak di basis data dibuang saat dibaca (fail-closed)', async () => {
    await db.pool.query(
      `INSERT INTO pages (slug, title, template, draft, published, published_at) VALUES ('rusak', 't', 'kosong', '[]'::jsonb, '[{"id":"x","type":"whatsapp","props":{"wa":"1"}}]'::jsonb, now())`,
    )
    const p = await import('@/lib/data/pages')
    expect((await p.getPublishedPage('rusak'))?.blocks).toEqual([])
  })
})
