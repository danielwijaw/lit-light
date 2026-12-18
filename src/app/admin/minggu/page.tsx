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
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Siapkan Minggu</h1>
        <p>Peran Anda belum diizinkan menyiapkan Minggu Ini. Hubungi Admin Gereja.</p>
      </main>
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
    <main
      className={`mx-auto flex flex-col gap-6 px-6 py-12 ${lengkap ? 'max-w-2xl' : 'max-w-[1240px]'}`}
    >
      <h1 className="text-2xl font-semibold text-primary">Siapkan Minggu</h1>
      <p className="text-lg">{sundayLabel(startsOn)}</p>
      <nav className="flex gap-4">
        <Link className="underline" href={`/admin/minggu?minggu=${addDays(startsOn, -7)}`}>
          Minggu sebelumnya
        </Link>
        <Link className="underline" href={`/admin/minggu?minggu=${next}`}>
          Minggu berikutnya
        </Link>
      </nav>

      {query.ok === 'draf' && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          Draf tersimpan. Belum terlihat oleh jemaat.
        </p>
      )}
      {query.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[query.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      {!record && previous && (
        <p>Isian awal diambil dari minggu lalu; tema, ayat, lagu, dan kabar dikosongkan.</p>
      )}

      {wa && (
        <section
          aria-labelledby="wa"
          className="flex max-w-2xl flex-col gap-3 rounded-2xl bg-card p-4"
        >
          <h2 id="wa" className="text-xl font-semibold">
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
              className="inline-flex min-h-12 items-center rounded-xl border border-primary px-6"
              href={`https://wa.me/?text=${encodeURIComponent(wa)}`}
              rel="noopener noreferrer"
            >
              Buka WhatsApp
            </a>
            <Link
              className="inline-flex min-h-12 items-center rounded-xl border border-primary px-6"
              href="/tayang"
            >
              Buka mode tayang
            </Link>
            <Link
              className="inline-flex min-h-12 items-center rounded-xl border border-primary px-6"
              href="/"
            >
              Lihat beranda
            </Link>
          </div>
        </section>
      )}

      {lengkap ? (
        <>
          <Link className="underline" href={`/admin/minggu?minggu=${startsOn}`}>
            Kembali ke langkah demi langkah
          </Link>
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
          <Link className="underline" href={`/admin/minggu?minggu=${startsOn}&mode=lengkap`}>
            Ubah semuanya sekaligus
          </Link>
        </>
      )}
    </main>
  )
}
