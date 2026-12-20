import { LINK_INLINE } from '@/components/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isAllBranches, managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listAllMembers, listCombinedMembers } from '@/lib/data/members'
import {
  ADULT_AGE,
  buildReport,
  ELDERLY_AGE,
  GROWTH_YEARS,
  type Person,
  SIDI_AGE_MIN,
} from '@/lib/members/report'
import { BRANCH_STATUS_LABELS, type BranchStatus } from '@/lib/members/schema'
import { AdminPage, NoAccess, Panel } from '@/components/admin/AdminPage'

// Memuat data pribadi jemaat: dirender per permintaan, tanpa cache bersama.
export const instant = false

const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

/** Hari ini menurut WIB (UTC+7), dibaca sebagai UTC. */
const todayWib = () => new Date(Date.now() + 7 * 3600_000)

function People({ items, empty }: { items: Person[]; empty: string }) {
  if (items.length === 0) return <p>{empty}</p>
  return (
    <ul className="flex flex-col gap-1">
      {items.map((p) => (
        <li key={p.id}>
          <Link className={LINK_INLINE} href={`/admin/jemaat/${p.id}`}>
            {p.name}
          </Link>
          {p.age !== null && <span> — {p.age} tahun</span>}
        </li>
      ))}
    </ul>
  )
}

function Section({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: React.ReactNode
}) {
  return (
    <Panel id={id} title={title}>
      {children}
    </Panel>
  )
}

export default async function LaporanJemaat({
  searchParams,
}: {
  searchParams: Promise<{ cabang?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'member.read', branchId)) {
    return (
      <NoAccess title="Laporan jemaat">Peran Anda belum diizinkan melihat data jemaat.</NoAccess>
    )
  }

  const now = todayWib()
  // Gabungan semua cabang hanya untuk Admin Gereja; tiap orang dihitung sekali.
  const combined = (await searchParams).cabang === 'semua' && isAllBranches(user.grants)
  const r = buildReport(
    combined ? await listCombinedMembers() : await listAllMembers(branchId, 'all'),
    now,
  )
  const month = MONTHS[now.getUTCMonth()]

  return (
    <AdminPage
      title={`Laporan jemaat${combined && ' — semua cabang'}`}

      back={{ href: '/admin/jemaat', label: 'Kembali ke daftar' }}
    >
      {isAllBranches(user.grants) &&
        (combined ? (
          <Link className={LINK_INLINE} href="/admin/jemaat/laporan">
            Lihat satu cabang saja
          </Link>
        ) : (
          <>
            <Link className={LINK_INLINE} href="/admin/jemaat/laporan?cabang=semua">
              Lihat gabungan semua cabang
            </Link>
          </>
        ))}

      <Section id="ringkas" title="Ringkasan">
        <dl className="grid grid-cols-2 gap-2">
          <dt>Jemaat hidup</dt>
          <dd>{r.totals.living}</dd>
          <dt>Anak (di bawah {ADULT_AGE} tahun)</dt>
          <dd>{r.totals.children}</dd>
          <dt>Lansia ({ELDERLY_AGE}+ tahun)</dt>
          <dd>{r.totals.elderly}</dd>
          <dt>Almarhum/ah tercatat</dt>
          <dd>{r.totals.deceased}</dd>
          {Object.entries(r.byBranchStatus).map(([s, n]) => (
            <div key={s} className="contents">
              <dt>{BRANCH_STATUS_LABELS[s as BranchStatus] ?? s}</dt>
              <dd>{n}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="ultah" title={`Ulang tahun bulan ${month}`}>
        {r.birthdays.length === 0 ? (
          <p>Tidak ada yang berulang tahun bulan ini.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {r.birthdays.map((b) => (
              <li key={b.id}>
                <Link className={LINK_INLINE} href={`/admin/jemaat/${b.id}`}>
                  {b.name}
                </Link>
                <span>
                  {' '}
                  — {b.day ? `tanggal ${b.day}` : 'tanggal belum diisi'}
                  {b.age !== null && `, ${b.age} tahun`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section id="nikah" title={`Ulang tahun pernikahan bulan ${month}`}>
        {r.anniversaries.length === 0 ? (
          <p>Tidak ada ulang tahun pernikahan bulan ini.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {r.anniversaries.map((a) => (
              <li key={`${a.day}-${a.names.join()}`}>
                {a.names.join(' & ')} — tanggal {a.day}, tahun ke-{a.years}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section id="lansia" title={`Lansia ${ELDERLY_AGE}+ (untuk kunjungan)`}>
        <People items={r.elderly} empty="Belum ada lansia tercatat." />
      </Section>

      <Section
        id="sidi"
        title={`Usia katekisasi/sidi (${SIDI_AGE_MIN}–${ADULT_AGE - 1} tahun, belum sidi)`}
      >
        <People items={r.sidiAge} empty="Tidak ada yang masuk usia katekisasi/sidi." />
      </Section>

      <Section id="belum-baptis" title="Anak belum dibaptis">
        <People items={r.unbaptizedChildren} empty="Semua anak sudah tercatat dibaptis." />
        <p className="text-sm">
          Jenis layanan (baptis anak atau penyerahan anak) berbeda antar gereja; di sini dihitung
          dari tanggal baptis yang terisi.
        </p>
      </Section>

      <Section id="keluarga" title="Rekap per keluarga">
        {r.households.length === 0 ? (
          <p>Belum ada rumah tangga.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {r.households.map((h) => (
              <li key={h.id ?? 'none'}>
                {h.name} — {h.living} orang{h.children > 0 && `, ${h.children} anak`}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section id="tumbuh" title={`Pertumbuhan ${GROWTH_YEARS} tahun terakhir`}>
        <table className="w-full text-left">
          <thead>
            <tr>
              <th scope="col">Tahun</th>
              <th scope="col">Lahir</th>
              <th scope="col">Baptis</th>
              <th scope="col">Sidi</th>
              <th scope="col">Pindah/keluar</th>
              <th scope="col">Meninggal</th>
            </tr>
          </thead>
          <tbody>
            {r.growth.map((g) => (
              <tr key={g.year}>
                <th scope="row">{g.year}</th>
                <td>{g.born}</td>
                <td>{g.baptized}</td>
                <td>{g.sidi}</td>
                <td>{g.left}</td>
                <td>{g.died}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-sm">
          Pindah/keluar dan meninggal dihitung dari jemaat yang diarsipkan (menurut tanggal arsip).
          Pindah masuk belum dicatat.
        </p>
      </Section>
    </AdminPage>
  )
}
