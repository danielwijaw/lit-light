import { afterEach, describe, expect, it, vi } from 'vitest'
import { newBlock } from '@/blocks/registry'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./pages')
}
afterEach(() => vi.unstubAllEnvs())

const blocks = () => [newBlock('text', { heading: 'H', body: 'B' })]

describe('pages (mode mock)', () => {
  it('halaman demo terbit dan masuk menu', async () => {
    const p = await load()
    expect((await p.getPublishedPage('tentang-kami'))?.title).toBe('Tentang Kami')
    expect(await p.listMenu()).toEqual([{ slug: 'tentang-kami', title: 'Tentang Kami' }])
    expect(await p.getPublishedPage('tidak-ada')).toBeNull()
  })
  it('alur: buat → draf tidak publik → terbit (snapshot) → sunting → batal terbit → hapus', async () => {
    const p = await load()
    const id = await p.createPage({
      branchId: 'b1',
      slug: 'natal',
      title: 'Natal',
      template: 'kosong',
      blocks: blocks(),
    })
    expect(id).not.toBe('slug_taken')
    expect(
      await p.createPage({
        branchId: 'b1',
        slug: 'natal',
        title: 'X',
        template: 'kosong',
        blocks: [],
      }),
    ).toBe('slug_taken')
    expect(await p.getPublishedPage('natal')).toBeNull()
    expect((await p.listPages('b1')).map((x) => x.slug)).toEqual(['natal', 'tentang-kami'])
    expect((await p.listPages('b2')).map((x) => x.slug)).toEqual(['tentang-kami'])

    expect(await p.publishPage(id, blocks())).toBe(true)
    expect((await p.getPublishedPage('natal'))?.title).toBe('Natal')
    await p.savePageDraft(id, { title: 'Natal 2026', blocks: [], showInMenu: true, menuOrder: 1 })
    // judul dan isi terbit tidak berubah sampai diterbitkan ulang
    expect((await p.getPublishedPage('natal'))?.title).toBe('Natal')
    expect((await p.getPublishedPage('natal'))?.blocks).toHaveLength(1)
    expect((await p.getPage(id))?.title).toBe('Natal 2026')
    expect((await p.listMenu()).map((m) => m.slug)).toEqual(['tentang-kami', 'natal'])

    expect(await p.unpublishPage(id)).toBe(true)
    expect(await p.getPublishedPage('natal')).toBeNull()
    expect((await p.listMenu()).map((m) => m.slug)).toEqual(['tentang-kami'])
    expect(await p.deletePage(id)).toBe(true)
    expect(await p.getPage(id)).toBeNull()
  })
  it('id tak dikenal → false/null', async () => {
    const p = await load()
    const x = '00000000-0000-4000-8000-000000000999'
    expect(
      await p.savePageDraft(x, { title: 't', blocks: [], showInMenu: false, menuOrder: 0 }),
    ).toBe(false)
    expect(await p.publishPage(x, [])).toBe(false)
    expect(await p.unpublishPage(x)).toBe(false)
    expect(await p.deletePage(x)).toBe(false)
    expect(await p.getPage(x)).toBeNull()
  })
  it('resetMockPages membuat seed ulang', async () => {
    const p = await load()
    await p.createPage({ branchId: null, slug: 'a', title: 'A', template: 'kosong', blocks: [] })
    p.resetMockPages()
    expect((await p.listPages(null)).map((x) => x.slug)).toEqual(['tentang-kami'])
  })
})
