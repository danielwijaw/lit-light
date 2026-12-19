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
export const metadata = { title: 'Cetak surat — Lit Light' }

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
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Cetak surat</h1>
        <p>Peran Anda belum diizinkan mencetak surat jemaat.</p>
      </main>
    )
  }
  const { id } = await params
  const { jenis } = await searchParams
  const kind = LETTER_KINDS.find((k) => k === jenis)
  const member = kind && /^[0-9a-f-]{36}$/i.test(id) ? await getMember(branchId, id) : null
  if (!kind || !member) notFound()
  if (member.anonymizedAt) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <p>Data jemaat ini sudah dianonimkan, jadi suratnya tidak bisa dicetak.</p>
      </main>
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
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-12 print:max-w-none print:p-0">
      <div className="flex flex-col gap-2 print:hidden">
        <Link className="underline" href={`/admin/jemaat/${member.id}`}>
          Kembali ke data jemaat
        </Link>
        <h1 className="text-2xl font-semibold text-primary">
          {LETTER_KIND_LABELS[kind]}: {member.fullName}
        </h1>
        {!member[dateKey] && (
          <p role="note" className="rounded-xl bg-accent/20 p-4">
            Tanggal untuk surat ini belum tercatat di data jemaat.
          </p>
        )}
        <p>
          Isi penandatangan di bawah, periksa pratinjau, lalu cetak. Surat ini memuat data pribadi:
          jangan dibagikan tanpa perlu.{' '}
          <Link className="underline" href="/admin/surat/format">
            Kelola format surat
          </Link>
        </p>
      </div>
      <LetterSheet
        formats={formats}
        vars={vars}
        today={todayWib()}
        logoUrl={church?.logoMediaId ? `/media/${church.logoMediaId}` : null}
      />
    </main>
  )
}
