import { cacheLife, cacheTag } from 'next/cache'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { BLOCKS } from '@/blocks/registry'
import { getChurchProfile } from '@/lib/data/church'
import { getPublishedPage, listMenu } from '@/lib/data/pages'
import { SiteNav } from './SiteNav'

/** Halaman terbit di-cache; dibuang per tag saat diterbitkan/dibatalkan/dihapus (spec §5a). */
export async function getPageData(slug: string) {
  'use cache'
  cacheLife('days')
  cacheTag(`page:${slug}`, 'menu')
  const [church, page, menu] = await Promise.all([
    getChurchProfile(),
    getPublishedPage(slug),
    listMenu(),
  ])
  return { churchName: church?.name ?? 'Lit Light', page, menu }
}

export async function PageContent({ slug }: { slug: string }) {
  await connection()
  const { churchName, page, menu } = await getPageData(slug)
  if (!page) notFound()

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
      <header className="flex flex-col">
        <Link
          href="/"
          className="inline-flex min-h-12 items-center text-lg font-semibold text-primary"
        >
          {churchName}
        </Link>
        <SiteNav menu={menu} />
      </header>
      <main className="flex flex-col gap-6">
        <h1 className="text-3xl font-bold">{page.title}</h1>
        {page.blocks
          .filter((b) => !b.hidden)
          .map((b) => {
            const { Render } = BLOCKS[b.type]
            return <Render key={b.id} props={b.props} />
          })}
      </main>
    </div>
  )
}
