'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { Notice, Panel } from '@/components/admin/AdminPage'
import { Icon } from '@/components/admin/icons'
import { BTN_SECONDARY } from '@/components/ui'
import { searchMembersAction, type SearchState } from './actions'

const INITIAL: SearchState = { searched: false, items: [] }

/** Cari jemaat; hasil diambil lewat Server Action sehingga nama yang dicari tidak ada di URL. */
export function MemberSearch() {
  const [state, action, pending] = useActionState(searchMembersAction, INITIAL)
  return (
    <Panel title="Cari jemaat" id="cari">
      <form action={action} className="flex flex-wrap gap-2" role="search">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Nama atau panggilan</span>
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            <Icon name="search" size={18} />
          </span>
          <input
            name="q"
            type="search"
            maxLength={80}
            placeholder="Nama atau panggilan"
            className="w-full pl-10"
          />
        </label>
        <button type="submit" disabled={pending} className={BTN_SECONDARY}>
          Cari
        </button>
      </form>
      <div aria-live="polite" className="flex flex-col gap-2">
        {state.error === 'izin' && (
          <Notice kind="error">Peran Anda belum diizinkan melihat jemaat.</Notice>
        )}
        {state.error === 'isian' && (
          <Notice kind="error">Tulis nama yang dicari (maksimal 80 huruf).</Notice>
        )}
        {state.searched && !state.error && state.items.length === 0 && <p>Tidak ada yang cocok.</p>}
        {state.items.length > 0 && (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {state.items.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5"
              >
                <Link
                  className="font-semibold text-primary underline underline-offset-4"
                  href={`/admin/jemaat/${m.id}`}
                >
                  {m.fullName}
                </Link>
                {m.householdName && <span className="text-muted">{m.householdName}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  )
}
