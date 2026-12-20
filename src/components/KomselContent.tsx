import { cacheLife, cacheTag } from 'next/cache'
import Link from 'next/link'
import { connection } from 'next/server'
import { listActiveKomsel } from '@/lib/data/komsel'
import { getSiteChrome } from '@/lib/data/site'
import {
  DAY_LABELS,
  filterFromQuery,
  filterKomsel,
  type Komsel,
  type KomselFilter,
} from '@/lib/komsel/schema'
import { PageIntro } from './PageHeader'
import { PublicHeader } from './PublicHeader'
import { BTN_PRIMARY, CARD, H2, LINK_INLINE, PAGE } from './ui'

/** Komsel yang tampil; saringan dilakukan setelahnya (tidak ikut kunci cache). */
export async function getPublicKomsel() {
  'use cache'
  cacheLife('hours')
  cacheTag('komsel', 'church')
  return { items: await listActiveKomsel() }
}

/** Tautan WhatsApp ke kantor dengan pesan terisi (nama komsel saja; tanpa data pribadi). */
export const joinLink = (officeWa: string, komselName: string) =>
  `https://wa.me/${officeWa}?text=${encodeURIComponent(`Halo, saya ingin tahu lebih lanjut tentang ${komselName}.`)}`

function Card({ k, officeWa }: { k: Komsel; officeWa: string }) {
  return (
    <li className={`${CARD} flex flex-col gap-2`}>
      <h3 className="text-px19 font-bold leading-tight">{k.name}</h3>
      <p>
        {DAY_LABELS[k.dayOfWeek]}, pukul {k.startTime.replace(':', '.')} · {k.area}
      </p>
      {k.description && <p>{k.description}</p>}
      {k.leaderNickname && <p>Pemimpin: {k.leaderNickname}</p>}
      {officeWa && (
        <a href={joinLink(officeWa, k.name)} className={`${BTN_PRIMARY} mt-1 self-start`}>
          Tanya lewat WhatsApp
        </a>
      )}
    </li>
  )
}

/** Murni presentasi (sinkron) agar mudah dites. */
export function KomselView(props: {
  officeWa: string
  all: Komsel[]
  filter: KomselFilter
  query: { wilayah?: string }
}) {
  const { officeWa, all, filter, query } = props
  const shown = filterKomsel(all, filter)
  const branches = [...new Map(all.map((k) => [k.branchId, k.branchName])).entries()]
  const filtered = Boolean(filter.branchId || filter.area || filter.day !== undefined)
  const groups = branches
    .map(([id, name]) => ({ id, name, items: shown.filter((k) => k.branchId === id) }))
    .filter((g) => g.items.length > 0)
  const field = 'min-h-12 rounded-xl border border-primary/40 bg-card px-4'
  return (
    <main className={PAGE}>
      <PageIntro title="Komsel">
        {all.length === 0
          ? 'Belum ada komsel yang tampil.'
          : `Ada ${all.length} komsel. Cari yang paling dekat dengan rumah Anda.`}
      </PageIntro>
      {all.length > 0 && (
        <form
          method="get"
          className="flex flex-col gap-3 rounded-2xl bg-soft p-[1.1111rem] text-on-soft"
        >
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
          <button type="submit" className={BTN_PRIMARY}>
            Cari komsel
          </button>
        </form>
      )}
      {all.length > 0 && shown.length === 0 && (
        <p>
          Belum ada komsel yang cocok. Coba wilayah lain, atau{' '}
          <Link className={LINK_INLINE} href="/komsel">
            lihat semua
          </Link>
          .
        </p>
      )}
      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`c-${g.id}`} className="flex flex-col gap-3">
          {(branches.length > 1 || filtered) && (
            <h2 id={`c-${g.id}`} className={H2}>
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
  )
}

export async function KomselContent({
  searchParams,
}: {
  searchParams: Promise<{ cabang?: string; wilayah?: string; hari?: string }>
}) {
  await connection()
  const q = await searchParams
  const [site, { items }] = await Promise.all([getSiteChrome(), getPublicKomsel()])
  return (
    <>
      <PublicHeader {...site} />
      <KomselView officeWa={site.officeWa} all={items} filter={filterFromQuery(q)} query={q} />
    </>
  )
}
