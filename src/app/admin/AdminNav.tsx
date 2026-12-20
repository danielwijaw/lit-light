'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Icon, type IconName } from '@/components/admin/icons'
import { LampMark } from '@/components/PublicHeader'
import { signOutAction } from './masuk/actions'

export type NavItem = { href: string; label: string; icon: IconName; badge?: number }
export type NavGroup = { title: string; items: NavItem[] }

function List({ groups, pathname }: { groups: NavGroup[]; pathname: string }) {
  const active = (href: string) =>
    href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
  return (
    <>
      {groups.map((g) => (
        <div key={g.title} className="flex flex-col gap-0.5">
          {g.title && (
            <p className="px-3 pb-1 pt-4 text-px13 font-bold uppercase tracking-wide text-muted">
              {g.title}
            </p>
          )}
          {g.items.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              aria-current={active(i.href) ? 'page' : undefined}
              className={`press-sm flex min-h-[42px] items-center gap-3 rounded-lg px-3 text-px16 ${
                active(i.href)
                  ? 'bg-soft font-bold text-primary'
                  : 'font-medium text-ink hover:bg-card'
              }`}
            >
              <Icon name={i.icon} size={19} />
              <span className="min-w-0 flex-1 truncate">{i.label}</span>
              {i.badge ? (
                <span className="rounded-full bg-accent px-2 py-0.5 text-px13 font-bold text-on-accent">
                  {i.badge}
                </span>
              ) : null}
            </Link>
          ))}
        </div>
      ))}
    </>
  )
}

function Account({ name, role }: { name: string; role: string }) {
  return (
    <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-soft font-extrabold text-primary"
      >
        {name.trim().charAt(0).toUpperCase() || '?'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold leading-tight">{name}</p>
        <p className="truncate text-px13 text-muted">{role}</p>
      </div>
      <form action={signOutAction}>
        <button
          type="submit"
          title="Keluar"
          className="press-sm flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-card hover:text-ink"
        >
          <Icon name="logout" size={19} />
          <span className="sr-only">Keluar</span>
        </button>
      </form>
    </div>
  )
}

/** Sidebar pengurus. Layar kecil: bilah atas dengan tombol "Menu" yang membuka daftar yang sama; hanya satu yang tampil. */
export function AdminNav({
  groups,
  name,
  role,
}: {
  groups: NavGroup[]
  name: string
  role: string
}) {
  const pathname = usePathname()
  const brand = (
    <div className="flex items-center gap-2.5">
      <LampMark size={34} />
      <span className="text-px19 font-extrabold">Lit Light</span>
    </div>
  )
  return (
    <aside className="border-b border-line bg-surface md:w-[15rem] md:shrink-0 md:border-b-0 md:border-r print:hidden">
      <nav
        aria-label="Menu pengurus"
        className="hidden flex-col gap-0.5 px-3 py-5 md:sticky md:top-0 md:flex md:max-h-screen md:overflow-y-auto"
      >
        <div className="px-3 pb-2">{brand}</div>
        <List groups={groups} pathname={pathname} />
        <Account name={name} role={role} />
      </nav>
      <details className="group px-4 md:hidden">
        <summary className="flex min-h-[60px] list-none items-center justify-between">
          {brand}
          <span className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 font-bold">
            <Icon name="menu" size={18} />
            Menu
          </span>
        </summary>
        <nav aria-label="Menu pengurus" className="flex flex-col gap-0.5 pb-4">
          <List groups={groups} pathname={pathname} />
          <Account name={name} role={role} />
        </nav>
      </details>
    </aside>
  )
}
