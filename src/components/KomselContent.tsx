import { cacheLife, cacheTag } from 'next/cache'
import Link from 'next/link'
import { connection } from 'next/server'
import { getChurchProfile } from '@/lib/data/church'
import { listActiveKomsel } from '@/lib/data/komsel'
import { listMenu, type MenuItem } from '@/lib/data/pages'
import {
  DAY_LABELS,
  filterFromQuery,
  filterKomsel,
  type Komsel,
  type KomselFilter,
} from '@/lib/komsel/schema'
import { SiteNav } from './SiteNav'

/** Komsel yang tampil + nama gereja, WA kantor, dan menu; saringan dilakukan setelahnya (tidak ikut kunci cache). */
export async function getPublicKomsel() {
  'use cache'
  cacheLife('hours')
  cacheTag('komsel', 'menu', 'church')
  const [church, items, menu] = await Promise.all([
    getChurchProfile(),
    listActiveKomsel(),
    listMenu(),
  ])
  return {
    churchName: church?.name ?? 'Lit Light',
    officeWa: church?.officeWa ?? '',
    items,
    menu,
  }
}

/** Tautan WhatsApp ke kantor dengan pesan terisi (nama komsel saja; tanpa data pribadi). */
export const joinLink = (officeWa: string, komselName: string) =>
  `https://wa.me/${officeWa}?text=${encodeURIComponent(`Halo, saya ingin tahu lebih lanjut tentang ${komselName}.`)}`

function Card({ k, officeWa }: { k: Komsel; officeWa: string }) {
  return (
    <li className="flex flex-col gap-2 rounded-2xl bg-card p-4">
      <h3 className="text-lg font-semibold">{k.name}</h3>
      <p>
        {DAY_LABELS[k.dayOfWeek]}, pukul {k.startTime.replace(':', '.')} · {k.area}
      </p>
      {k.description && <p>{k.description}</p>}
      {k.leaderNickname && <p>Pemimpin: {k.leaderNickname}</p>}
      {officeWa && (
        <a
          href={joinLink(officeWa, k.name)}
          className="press inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 font-semibold text-on-primary"
        >
          Tanya lewat WhatsApp
        </a>
      )}
    </li>
  )
}

/** Murni presentasi (sinkron) agar mudah dites. */
export function KomselView(props: {
  churchName: string
  officeWa: string
  menu: MenuItem[]
  all: Komsel[]
  filter: KomselFilter
  query: { wilayah?: string }
}) {
  const { churchName, officeWa, menu, all, filter, query } = props
  const shown = filterKomsel(all, filter)
  const branches = [...new Map(all.map((k) => [k.branchId, k.branchName])).entries()]
  const filtered = Boolean(filter.branchId || filter.area || filter.day !== undefined)
  const groups = branches
    .map(([id, name]) => ({ id, name, items: shown.filter((k) => k.branchId === id) }))
    .filter((g) => g.items.length > 0)
  const field = 'min-h-12 rounded-xl border border-primary/40 bg-card px-4'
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
        <h1 className="text-3xl font-bold">Komsel</h1>
        <p>
          {all.length === 0
            ? 'Belum ada komsel yang tampil.'
            : `Ada ${all.length} komsel. Cari yang paling dekat dengan rumah Anda.`}
        </p>
        {all.length > 0 && (
          <form method="get" className="flex flex-col gap-3 rounded-2xl bg-soft p-4 text-on-soft">
            <label className="flex flex-col gap-1">
              Wilayah (nama kelurahan atau perumahan)
              <input
                name="wilayah"
                defaultValue={query.wilayah ?? ''}
                maxLength={100}
                className={field}
              />
            </label>
            {branches.length > 1 && (
              <label className="flex flex-col gap-1">
                Cabang
                <select name="cabang" defaultValue={filter.branchId ?? ''} className={field}>
                  <option value="">Semua cabang</option>
                  {branches.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1">
              Hari
              <select
                name="hari"
                defaultValue={filter.day === undefined ? '' : String(filter.day)}
                className={field}
              >
                <option value="">Semua hari</option>
                {DAY_LABELS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="press min-h-12 rounded-xl bg-primary px-6 font-semibold text-on-primary"
            >
              Cari komsel
            </button>
          </form>
        )}
        {all.length > 0 && shown.length === 0 && (
          <p>
            Belum ada komsel yang cocok. Coba wilayah lain, atau{' '}
            <Link className="underline" href="/komsel">
              lihat semua
            </Link>
            .
          </p>
        )}
        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`c-${g.id}`} className="flex flex-col gap-3">
            {(branches.length > 1 || filtered) && (
              <h2 id={`c-${g.id}`} className="text-xl font-semibold text-primary">
                {g.name}
              </h2>
            )}
            <ul className="stagger flex flex-col gap-3">
              {g.items.map((k) => (
                <Card key={k.id} k={k} officeWa={officeWa} />
              ))}
            </ul>
          </section>
        ))}
        {!officeWa && all.length > 0 && (
          <p>Untuk bergabung, tanyakan ke kantor gereja saat ibadah.</p>
        )}
      </main>
    </div>
  )
}

export async function KomselContent({
  searchParams,
}: {
  searchParams: Promise<{ cabang?: string; wilayah?: string; hari?: string }>
}) {
  await connection()
  const q = await searchParams
  const { churchName, officeWa, items, menu } = await getPublicKomsel()
  return (
    <KomselView
      churchName={churchName}
      officeWa={officeWa}
      menu={menu}
      all={items}
      filter={filterFromQuery(q)}
      query={q}
    />
  )
}
