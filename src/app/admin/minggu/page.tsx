import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CopyButton } from '@/components/CopyButton'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getChurchProfile } from '@/lib/data/church'
import { getGrants } from '@/lib/data/grants'
import { rosterOverview } from '@/lib/data/roster'
import { getWeekRecord, lastSungSongs } from '@/lib/data/weeks'
import { getEnv } from '@/lib/env'
import { addDays, isMonday, sundayLabel, weekStart, whatsappText } from '@/lib/weeks/content'
import { initialContent } from '@/lib/weeks/form'
import { listMenu } from '@/lib/data/pages'
import { liturgicalName } from '@/lib/weeks/liturgical'
import { clampStep } from '@/lib/weeks/wizard'
import { WeekForm } from './WeekForm'
import { Wizard } from './Wizard'
import { AdminPage, Flash, NoAccess, Notice } from '@/components/admin/AdminPage'
import { BTN_SECONDARY } from '@/components/ui'
import { WeekNav } from './WeekNav'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

const GALAT: Record<string, string> = {
  cabang: 'Cabang atau tanggal tidak dikenali.',
  izin: 'Peran Anda belum diizinkan melakukan itu.',
  isian: 'Ada isian yang belum tepat (jam harus HH:MM, tautan harus https). Silakan periksa lagi.',
  belum: 'Belum ada isian tersimpan untuk minggu ini. Mulai dari langkah 1.',
  'foto-format':
    'Foto ditolak: pakai JPEG, PNG, atau WebP yang utuh (SVG tidak diterima). Isian lain sudah tersimpan.',
  'foto-ukuran': 'Foto ditolak: ukuran berkas maksimal 5 MB. Isian lain sudah tersimpan.',
  'foto-penyimpanan':
    'Penyimpanan berkas belum disiapkan, jadi foto belum bisa diunggah. Isian lain sudah tersimpan.',
}

export default async function SiapkanMinggu({
  searchParams,
}: {
  searchParams: Promise<{
    minggu?: string
    ok?: string
    galat?: string
    langkah?: string
    mode?: string
  }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const query = await searchParams
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  const startsOn = query.minggu && isMonday(query.minggu) ? query.minggu : weekStart(new Date())

  if (query.ok === 'terbit' && branchId) redirect(`/admin/minggu/terbit?minggu=${startsOn}`)

  if (!branchId || !can(user, 'announcement.write', branchId)) {
    return (
      <NoAccess title="Siapkan Minggu">
        Peran Anda belum diizinkan menyiapkan Minggu Ini. Hubungi Admin Gereja.
      </NoAccess>
    )
  }

  const canPublish = can(user, 'week.publish', branchId)
  const lengkap = query.mode === 'lengkap'
  const step = clampStep(query.langkah)
  const [record, previous, church, menu] = await Promise.all([
    getWeekRecord(branchId, startsOn),
    getWeekRecord(branchId, addDays(startsOn, -7)),
    getChurchProfile(),
    lengkap ? Promise.resolve([]) : listMenu(),
  ])
  const content = initialContent(
    record?.draft ?? null,
    previous?.draft ?? null,
    church?.serviceTimes ?? [],
  )
  const next = addDays(startsOn, 7)
  const [overview, lastSung] = await Promise.all([
    rosterOverview(branchId, addDays(startsOn, 6)),
    lengkap || step !== 2
      ? Promise.resolve(new Map<string, string>())
      : lastSungSongs(branchId, startsOn),
  ])
  const publicRoster = overview
    .map((r) => ({
      roleName: r.roleName,
      names: r.people.filter((p) => p.visible).map((p) => p.displayName),
    }))
    .filter((r) => r.names.length > 0)
  const wa =
    record?.published && church
      ? whatsappText(
          church.name,
          startsOn,
          record.published,
          publicRoster,
          `${getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/warta/${startsOn}`,
        )
      : null

  return (
    <AdminPage
      title="Siapkan Minggu"
      description={sundayLabel(startsOn)}
      width={lengkap ? 'narrow' : 'wide'}
      actions={<WeekNav prev={addDays(startsOn, -7)} next={next} />}
    >
      {query.ok === 'draf' && (
        <Notice kind="ok">Draf tersimpan. Belum terlihat oleh jemaat.</Notice>
      )}
      <Flash galat={query.galat} galatMap={GALAT} />
      {!record && previous && (
        <p>Isian awal diambil dari minggu lalu; tema, ayat, lagu, dan kabar dikosongkan.</p>
      )}

      {wa && (
        <section
          aria-labelledby="wa"
          className="flex max-w-2xl flex-col gap-3 rounded-2xl border border-line bg-surface shadow-sm p-4"
        >
          <h2 id="wa" className="text-px19 font-extrabold">
            Teks WhatsApp
          </h2>
          <textarea
            readOnly
            rows={10}
            value={wa}
            aria-label="Teks WhatsApp"
            className="w-full rounded-xl border border-primary/40 p-3"
          />
          <div className="flex flex-wrap gap-3">
            <CopyButton text={wa} />
            <a
              className={BTN_SECONDARY}
              href={`https://wa.me/?text=${encodeURIComponent(wa)}`}
              rel="noopener noreferrer"
            >
              Buka WhatsApp
            </a>
            <Link className={BTN_SECONDARY} href="/tayang">
              Buka mode tayang
            </Link>
            <Link className={BTN_SECONDARY} href="/">
              Lihat beranda
            </Link>
          </div>
        </section>
      )}

      {lengkap ? (
        <>
          <div>
            <Link className={BTN_SECONDARY} href={`/admin/minggu?minggu=${startsOn}`}>
              Kembali ke langkah demi langkah
            </Link>
          </div>
          <WeekForm startsOn={startsOn} content={content} canPublish={canPublish} />
        </>
      ) : (
        <>
          <Wizard
            startsOn={startsOn}
            step={step}
            content={content}
            suggestedName={liturgicalName(addDays(startsOn, 6))}
            canPublish={canPublish}
            published={Boolean(record?.published)}
            roster={overview}
            lastSung={Object.fromEntries(lastSung)}
            preview={{
              church: {
                name: church?.name ?? 'Lit Light',
                logoMediaId: church?.logoMediaId ?? null,
                city: church?.city ?? '',
                address: church?.address ?? '',
                officeHours: church?.officeHours ?? '',
                officeWa: church?.officeWa ?? '',
                serviceTimes: church?.serviceTimes ?? [],
              },
              menu,
            }}
          />
          <div>
            <Link className={BTN_SECONDARY} href={`/admin/minggu?minggu=${startsOn}&mode=lengkap`}>
              Ubah semuanya sekaligus
            </Link>
          </div>
        </>
      )}
    </AdminPage>
  )
}
