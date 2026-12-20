import { AdminPage, Notice, Panel } from '@/components/admin/AdminPage'
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CopyButton } from '@/components/CopyButton'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getChurchProfile } from '@/lib/data/church'
import { getGrants } from '@/lib/data/grants'
import { publicRoster } from '@/lib/data/roster'
import { getWeekRecord } from '@/lib/data/weeks'
import { loadWarta } from '@/lib/data/warta'
import { getEnv } from '@/lib/env'
import { addDays, isMonday, weekStart, whatsappText } from '@/lib/weeks/content'
import { buildSlides } from '@/lib/weeks/slides'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

/** "Minggu Ini sudah terbit" (kanvas Terbit): tiga keluaran siap pakai tanpa mengetik ulang. */
export default async function MingguTerbit({
  searchParams,
}: {
  searchParams: Promise<{ minggu?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const q = await searchParams
  const startsOn = q.minggu && isMonday(q.minggu) ? q.minggu : weekStart(new Date())
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'announcement.write', branchId)) redirect('/admin/minggu')

  const [record, church] = await Promise.all([
    getWeekRecord(branchId, startsOn),
    getChurchProfile(),
  ])
  if (!record?.published || !church) redirect(`/admin/minggu?minggu=${startsOn}&galat=belum`)

  const roster = await publicRoster(branchId, addDays(startsOn, 6))
  const slides = buildSlides(church.name, startsOn, record.published, roster)
  const warta = await loadWarta(startsOn)
  const wa = whatsappText(
    church.name,
    startsOn,
    record.published,
    roster,
    `${getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/warta/${startsOn}`,
  )
  const first = slides[0]
  const pages = warta?.startsOn === startsOn ? warta.pages.length : 0

  return (
    <AdminPage
      title="Minggu Ini sudah terbit"
      description="Beranda situs sudah berganti. Tiga hal di bawah ini tinggal dipakai, tanpa mengetik ulang."
      actions={
        <Link className={BTN_SECONDARY} href={`/admin/minggu?minggu=${startsOn}`}>
          Ubah Minggu Ini
        </Link>
      }
    >
      <Notice kind="ok">
        Terbit. Ada yang salah ketik? Ubah lalu terbitkan ulang; semua keluaran ikut berganti.
      </Notice>
      <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_1fr_0.8fr]">
        <Panel id="t-wa" title="Teks untuk grup WhatsApp">
          <pre
            aria-label="Teks WhatsApp"
            className="whitespace-pre-wrap rounded-b-[14px] rounded-tl-sm rounded-tr-[14px] bg-[#E7F6E1] px-4 py-3.5 font-sans text-[15px] leading-[1.55] text-[#16303D]"
          >
            {wa}
          </pre>
          <div className="flex gap-2.5">
            <CopyButton text={wa} label="Salin teks" className={`${BTN_PRIMARY} flex-1`} />
            <a
              className={`${BTN_SECONDARY} flex-1`}
              href={`https://wa.me/?text=${encodeURIComponent(wa)}`}
              rel="noopener noreferrer"
            >
              Buka WhatsApp
            </a>
          </div>
        </Panel>

        <Panel id="t-slide" title="Slide pengumuman untuk proyektor">
          <div className="flex aspect-video flex-col justify-between rounded-[10px] bg-board px-[18px] py-4 text-on-board">
            <p className="text-xs text-board-muted">
              {first.tag}, 1 dari {slides.length}
            </p>
            <div>
              <p className="board-figure text-3xl text-accent">{first.kicker}</p>
              <p className="text-xl font-extrabold leading-tight">{first.title}</p>
            </div>
          </div>
          <p className="text-[15px] text-muted">
            {slides.length} slide, berganti tiap 12 detik. Buka di laptop proyektor, tekan F untuk
            layar penuh.
          </p>
          <Link className={BTN_PRIMARY} href="/tayang">
            Buka mode tayang
          </Link>
        </Panel>

        <Panel id="t-warta" title="Warta">
          <div className="flex gap-2.5">
            <div className="flex aspect-[1/1.41] flex-1 flex-col gap-1.5 rounded-md border border-line bg-surface p-2 text-[9px] text-muted">
              <span className="h-4 rounded-sm bg-board" />
              Cetak A5
            </div>
            {pages > 0 && (
              // eslint-disable-next-line @next/next/no-img-element -- gambar PNG dinamis dari rute sendiri
              <img
                src={`/warta/${startsOn}/story/1`}
                alt="Halaman pertama warta format story"
                className="aspect-[9/16] w-[30%] rounded-md bg-board object-cover"
              />
            )}
          </div>
          <Link className={BTN_SECONDARY} href={`/warta/${startsOn}`}>
            Lihat dan unduh
          </Link>
          <Link className={BTN_SECONDARY} href="/">
            Lihat beranda situs
          </Link>
        </Panel>
      </div>
    </AdminPage>
  )
}
