'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { searchMembersAction, type SearchState } from './actions'

const INITIAL: SearchState = { searched: false, items: [] }

/** Cari jemaat; hasil diambil lewat Server Action sehingga nama yang dicari tidak ada di URL. */
export function MemberSearch() {
  const [state, action, pending] = useActionState(searchMembersAction, INITIAL)
  return (
    <section aria-labelledby="cari" className="flex flex-col gap-3">
      <h2 id="cari" className="text-xl font-semibold">
        Cari jemaat
      </h2>
      <form action={action} className="flex flex-wrap gap-3" role="search">
        <input
          name="q"
          type="search"
          maxLength={80}
          aria-label="Nama atau panggilan"
          placeholder="Nama atau panggilan"
          className="min-h-12 flex-1 rounded-xl border border-primary/40 bg-card px-4"
        />
        <button
          type="submit"
          disabled={pending}
          className="min-h-12 rounded-xl bg-primary px-8 text-on-primary"
        >
          Cari
        </button>
      </form>
      <div aria-live="polite">
        {state.error === 'izin' && <p role="alert">Peran Anda belum diizinkan melihat jemaat.</p>}
        {state.error === 'isian' && <p role="alert">Tulis nama yang dicari (maksimal 80 huruf).</p>}
        {state.searched && !state.error && state.items.length === 0 && <p>Tidak ada yang cocok.</p>}
        {state.items.length > 0 && (
          <ul className="flex flex-col gap-2">
            {state.items.map((m) => (
              <li key={m.id}>
                <Link className="underline" href={`/admin/jemaat/${m.id}`}>
                  {m.fullName}
                </Link>
                {m.householdName && <span> — {m.householdName}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
