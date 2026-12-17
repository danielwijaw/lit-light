import { renderToStaticMarkup } from 'react-dom/server'
import { Suspense } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('next/server', () => ({ connection: vi.fn(async () => {}) }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
afterEach(() => vi.unstubAllEnvs())
function env() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
}

describe('PageContent', () => {
  it('halaman terbit: judul, blok, menu; tag cache per halaman', async () => {
    env()
    const { PageContent } = await import('./PageContent')
    const html = renderToStaticMarkup(await PageContent({ slug: 'tentang-kami' }))
    expect(html).toContain('<h1')
    expect(html).toContain('Tentang Kami')
    expect(html).toContain('Siapa kami')
    expect(html).toContain('/pertama-kali#kartu-tamu')
    expect(html).toContain('aria-label="Menu situs"')
    expect((await import('next/cache')).cacheTag).toHaveBeenCalledWith('page:tentang-kami', 'menu')
  })
  it('blok tersembunyi tidak dirender', async () => {
    env()
    const pages = await import('@/lib/data/pages')
    const { newBlock } = await import('@/blocks/registry')
    const shown = newBlock('text', { heading: 'Tampil', body: 'x' })
    const hidden = { ...newBlock('text', { heading: 'Rahasia', body: 'x' }), hidden: true }
    const id = (await pages.createPage({
      branchId: null,
      slug: 'uji',
      title: 'Uji',
      template: 'kosong',
      blocks: [],
    })) as string
    await pages.publishPage(id, [shown, hidden])
    const { PageContent } = await import('./PageContent')
    const html = renderToStaticMarkup(await PageContent({ slug: 'uji' }))
    expect(html).toContain('Tampil')
    expect(html).not.toContain('Rahasia')
  })
  it('slug tidak ada atau belum terbit → notFound', async () => {
    env()
    const { PageContent } = await import('./PageContent')
    await expect(PageContent({ slug: 'tidak-ada' })).rejects.toThrow('NOT_FOUND')
  })
})

describe('/[slug] dan SiteNav', () => {
  it('rute dibungkus Suspense', async () => {
    env()
    const { default: Page } = await import('@/app/[slug]/page')
    const tree = Page({ params: Promise.resolve({ slug: 'tentang-kami' }) })
    expect(tree.type).toBe(Suspense)
    // isi Suspense: komponen async yang mengurai params lalu merender halaman
    const child = tree.props.children
    const content = await child.type(child.props)
    const html = renderToStaticMarkup(await content.type(content.props))
    expect(html).toContain('Siapa kami')
  })
  it('SiteNav kosong → tidak merender apa-apa; berisi → tautan ke /slug', async () => {
    env()
    const { SiteNav } = await import('./SiteNav')
    expect(renderToStaticMarkup(<SiteNav menu={[]} />)).toBe('')
    expect(renderToStaticMarkup(<SiteNav menu={[{ slug: 'natal', title: 'Natal' }]} />)).toContain(
      'href="/natal"',
    )
  })
})
