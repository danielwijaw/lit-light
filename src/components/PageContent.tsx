import { cacheLife, cacheTag } from 'next/cache'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { BLOCKS } from '@/blocks/registry'
import { getPublishedPage } from '@/lib/data/pages'
import { getSiteChrome } from '@/lib/data/site'
import { PageIntro } from './PageHeader'
import { PublicHeader } from './PublicHeader'
import { PAGE } from './ui'

/** Halaman terbit di-cache; dibuang per tag saat diterbitkan/dibatalkan/dihapus (spec §5a). */
export async function getPageData(slug: string) {
  'use cache'
  cacheLife('days')
  cacheTag(`page:${slug}`)
  return { page: await getPublishedPage(slug) }
}

export async function PageContent({ slug }: { slug: string }) {
  await connection()
  const [site, { page }] = await Promise.all([getSiteChrome(), getPageData(slug)])
  if (!page) notFound()

  return (
    <>
      <PublicHeader {...site} />
      <main className={PAGE}>
        <PageIntro title={page.title} />
        {page.blocks
          .filter((b) => !b.hidden)
          .map((b) => {
            const { Render } = BLOCKS[b.type]
            return <Render key={b.id} props={b.props} />
          })}
      </main>
    </>
  )
}
