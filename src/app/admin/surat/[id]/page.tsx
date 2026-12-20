import { NoAccess, Notice } from '@/components/admin/AdminPage'
import { Icon } from '@/components/admin/icons'
import { LINK_INLINE } from '@/components/ui'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { getChurchProfile } from '@/lib/data/church'
import { getFamily } from '@/lib/data/family'
import { getGrants } from '@/lib/data/grants'
import { listFormats } from '@/lib/data/letters'
import { getMember } from '@/lib/data/members'
import { formatLongDate } from '@/lib/letters/render'
import { LETTER_DATE_FIELD, LETTER_KINDS, LETTER_KIND_LABELS } from '@/lib/letters/schema'
import { LetterSheet } from './LetterSheet'

// Memuat data pribadi: per permintaan, tidak pernah di-cache bersama.
export const instant = false
export const metadata = { title: 'Cetak surat' }

/** Hari ini menurut WIB (UTC+7), format tanggal isian. */
const todayWib = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10)

export default async function CetakSurat({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ jenis?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  const user = { id: session.user.id, grants }
  const branchId = await managedBranchId(grants)
  if (!branchId || !can(user, 'member.read', branchId)) {
    return (
      <NoAccess title="Cetak surat">Peran Anda belum diizinkan mencetak surat jemaat.</NoAccess>
    )
  }
  const { id } = await params
  const { jenis } = await searchParams
  const kind = LETTER_KINDS.find((k) => k === jenis)
  const member = kind && /^[0-9a-f-]{36}$/i.test(id) ? await getMember(branchId, id) : null
  if (!kind || !member) notFound()
  if (member.anonymizedAt) {
    return (
      <NoAccess title="Cetak surat">
        Data jemaat ini sudah dianonimkan, jadi suratnya tidak bisa dicetak.
      </NoAccess>
    )
  }

  const [church, family, formats] = await Promise.all([
    getChurchProfile(),
    kind === 'nikah' ? getFamily(branchId, member.id) : Promise.resolve(null),
    listFormats(kind),
  ])
  // Jejak akses data pribadi: hanya id jemaat dan jenis surat.
  await recordAudit({
    actorUserId: user.id,
    action: 'letter.opened',
    targetType: 'member',
    targetId: member.id,
    branchId,
    details: { kind },
  })
  const dateKey = LETTER_DATE_FIELD[kind]
  const vars = {
    nama: member.fullName,
    pasangan: family?.spouses[0]?.fullName ?? '',
    tanggal_baptis: formatLongDate(member.baptizedOn),
    tanggal_sidi: formatLongDate(member.sidiOn),
    tanggal_nikah: formatLongDate(member.marriedOn),
    gereja: church?.name ?? '',
    kota: church?.city ?? '',
  }
  return (
    <main className="mx-auto flex w-full max-w-[100rem] flex-col gap-6 px-4 py-6 md:px-8 md:py-8 print:max-w-none print:p-0">
      <header className="flex flex-col gap-3 print:hidden">
        <Link
          href={`/admin/jemaat/${member.id}`}
          className="press-sm inline-flex min-h-[40px] items-center gap-1 self-start text-px15 font-semibold text-muted hover:text-ink"
        >
          <Icon name="back" size={16} />
          Data jemaat
        </Link>
        <div>
          <h1 className="text-px28 font-extrabold leading-tight tracking-tight">
            {LETTER_KIND_LABELS[kind]}: {member.fullName}
          </h1>
          <p className="mt-1 max-w-2xl text-muted">
            Isi penandatangan, periksa pratinjau, lalu cetak. Surat ini memuat data pribadi: jangan
            dibagikan tanpa perlu.{' '}
            <Link className={LINK_INLINE} href="/admin/surat/format">
              Kelola format surat
            </Link>
          </p>
        </div>
        {!member[dateKey] && (
          <Notice kind="warn">Tanggal untuk surat ini belum tercatat di data jemaat.</Notice>
        )}
      </header>
      <LetterSheet
        formats={formats}
        vars={vars}
        today={todayWib()}
        logoUrl={church?.logoMediaId ? `/media/${church.logoMediaId}` : null}
      />
    </main>
  )
}
