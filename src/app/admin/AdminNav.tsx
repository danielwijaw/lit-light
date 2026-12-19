'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LampMark } from '@/components/PublicHeader'
import { signOutAction } from './masuk/actions'

export type NavItem = { href: string; label: string; badge?: number }
export type NavGroup = { title: string; items: NavItem[] }

function List({ groups, pathname }: { groups: NavGroup[]; pathname: string }) {
  const active = (href: string) =>
    href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
  return (
    <>
      {groups.map((g) => (
        <div key={g.title} className="flex flex-col gap-1.5">
          {g.title && (
            <p className="px-3.5 pt-3 text-px13 font-bold uppercase tracking-wide text-muted">
              {g.title}
            </p>
          )}
          {g.items.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              aria-current={active(i.href) ? 'page' : undefined}
              className={`press-sm flex min-h-[48px] items-center justify-between gap-2 rounded-xl px-3.5 ${
                active(i.href) ? 'bg-board font-bold text-on-board' : 'text-ink hover:bg-surface'
              }`}
            >
              {i.label}
              {i.badge ? (
                <span className="rounded-full bg-accent px-2 py-0.5 text-px13 font-bold text-on-accent">
                  {i.badge}
                </span>
              ) : null}
            </Link>
          ))}
        </div>
      ))}
      <form action={signOutAction} className="mt-4">
        <button
          type="submit"
          className="press-sm flex min-h-[48px] w-full items-center rounded-xl border border-line px-3.5 text-left"
        >
          Keluar
        </button>
      </form>
    </>
  )
}

/** Sidebar pengurus (kanvas Dasbor). Layar kecil: tombol "Menu" membuka daftar yang sama; hanya satu yang tampil. */
export function AdminNav({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname()
  const brand = (
    <div className="flex items-center gap-2.5 px-2">
      <LampMark size={36} />
      <span className="text-lg font-extrabold">Lit Light</span>
    </div>
  )
  return (
    <aside className="bg-card md:w-[260px] md:shrink-0 print:hidden">
      <nav
        aria-label="Menu pengurus"
        className="hidden flex-col gap-1.5 px-4 py-6 md:sticky md:top-0 md:flex md:max-h-screen md:overflow-y-auto"
      >
        <div className="pb-4">{brand}</div>
        <List groups={groups} pathname={pathname} />
      </nav>
      <details className="group px-4 md:hidden">
        <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between">
          {brand}
          <span className="rounded-xl bg-surface px-3.5 py-2.5 font-bold">Menu</span>
        </summary>
        <nav aria-label="Menu pengurus" className="flex flex-col gap-1.5 pb-4">
          <List groups={groups} pathname={pathname} />
        </nav>
      </details>
    </aside>
  )
}
