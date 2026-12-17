import Link from 'next/link'
import type { MenuItem } from '@/lib/data/pages'

/** Menu situs: halaman terbit yang ditandai "tampil di menu" (satu tingkat; sub-menu menyusul). */
export function SiteNav({ menu }: { menu: MenuItem[] }) {
  if (menu.length === 0) return null
  return (
    <nav aria-label="Menu situs">
      <ul className="flex flex-wrap gap-x-5">
        {menu.map((m) => (
          <li key={m.slug}>
            <Link href={`/${m.slug}`} className="inline-flex min-h-12 items-center underline">
              {m.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
