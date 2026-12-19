import { cookies } from 'next/headers'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { isAllBranches, managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getFamily, listConsents, listLinkOptions } from '@/lib/data/family'
import { listBranches } from '@/lib/data/branches'
import { listDevices } from '@/lib/data/devices'
import { NEW_LINK_COOKIE } from '@/lib/devices/token'
import { getEnv } from '@/lib/env'
import { getMember, listHouseholds, memberBranches } from '@/lib/data/members'
import { LETTER_DATE_FIELD, LETTER_KINDS, LETTER_KIND_LABELS } from '@/lib/letters/schema'
import { ageOf, birthLabel, isChild } from '@/lib/members/schema'
import { ConsentSection, FamilySection } from '../FamilySections'
import { ArchiveSection } from '../ArchiveSection'
import { CrossBranch } from '../CrossBranch'
import { DataRights } from '../DataRights'
import { DevicesSection } from '../DevicesSection'
import { MemberForm } from '../MemberForm'

export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengubah jemaat.',
  isian:
    'Ada isian yang belum tepat (nama wajib, tanggal harus nyata, nomor WhatsApp harus benar).',
  rumah: 'Rumah tangga yang dipilih tidak ditemukan di cabang ini.',
  lingkaran: 'Hubungan itu tidak mungkin (seseorang tidak bisa menjadi leluhur dirinya sendiri).',
  ganda: 'Hubungan itu sudah tercatat.',
  tujuan: 'Cabang tujuan tidak sah.',
  ada: 'Jemaat ini sudah aktif di cabang itu.',
  sudah: 'Persetujuan untuk tujuan itu sudah aktif.',
  wali: 'Persetujuan anak harus dari orang tua atau wali yang sudah tertaut di Keluarga.',
  konfirmasi: 'Konfirmasi belum lengkap: centang pernyataan atau ketik HAPUS.',
  anonim: 'Jemaat ini sudah dianonimkan.',
  arsip: 'Status arsip jemaat ini sudah berubah. Muat ulang halaman.',
}
const OK: Record<string, string> = {
  dibuat: 'Jemaat ditambahkan.',
  diubah: 'Perubahan tersimpan.',
  hubungan: 'Hubungan keluarga ditautkan.',
  dilepas: 'Hubungan dilepas.',
  setuju: 'Persetujuan dicatat.',
  ditarik: 'Persetujuan ditarik.',
  anonim: 'Jemaat dianonimkan. Data pribadinya sudah dihapus.',
  diarsipkan: 'Jemaat diarsipkan.',
  cabang: 'Jemaat didaftarkan juga di cabang itu.',
  dipulihkan: 'Jemaat dipulihkan ke daftar aktif.',
  tautan: 'Tautan sambung HP dibuat.',
  dicabut: 'HP diputuskan dari jadwal pelayanan.',
}

/** Hari ini menurut WIB (UTC+7), format tanggal isian. */
const todayWib = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10)

export default async function DetailJemaat({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ok?: string; galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'member.read', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Jemaat</h1>
        <p>Peran Anda belum diizinkan melihat data jemaat.</p>
      </main>
    )
  }

  const { id } = await params
  const member = /^[0-9a-f-]{36}$/i.test(id) ? await getMember(branchId, id) : null
  if (!member) notFound()
  const q = await searchParams
  const mayWrite = can(user, 'member.write', branchId)
  const canWrite = mayWrite && !member.anonymizedAt && !member.archive
  const canErase = can(user, 'member.erase', branchId)
  const age = ageOf(member)
  // Keanggotaan di cabang lain hanya terlihat oleh Admin Gereja (lintas cabang).
  const branches = isAllBranches(user.grants) ? await listBranches() : []
  const memberships = branches.length > 1 ? await memberBranches(member.id) : []
  const targets = branches.filter(
    (b) =>
      b.id !== branchId &&
      can(user, 'member.write', b.id) &&
      !memberships.some((m) => m.branchId === b.id && !m.archived),
  )
  const child = isChild(member)
  const devices = canWrite ? await listDevices(member.id) : []
  const fresh = canWrite ? (await cookies()).get(NEW_LINK_COOKIE)?.value : undefined
  const link =
    fresh && fresh.startsWith(`${member.id}.`)
      ? `${getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/tautan/${fresh.slice(member.id.length + 1)}`
      : null
  const [family, options, consents] = await Promise.all([
    getFamily(branchId, member.id),
    canWrite ? listLinkOptions(branchId, member.id) : Promise.resolve([]),
    listConsents(branchId, member.id),
  ])

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <Link className="underline" href="/admin/jemaat">
        Kembali ke daftar
      </Link>
      <h1 className="text-2xl font-semibold text-primary">{member.fullName}</h1>
      {q.ok && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[q.ok] ?? 'Tersimpan.'}
        </p>
      )}
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {birthLabel(member) && (
          <>
            <dt className="font-semibold">Lahir</dt>
            <dd>
              {birthLabel(member)}
              {age !== null && ` (${age} tahun)`}
            </dd>
          </>
        )}
        {member.household && (
          <>
            <dt className="font-semibold">Rumah tangga</dt>
            <dd>{member.household.name}</dd>
          </>
        )}
      </dl>
      {child && (
        <p role="note" className="rounded-xl bg-accent/20 p-4">
          Anak di bawah 18 tahun. Data anak tidak ditampilkan di luar pengurus tanpa persetujuan
          orang tua atau wali (catat persetujuannya di bagian Persetujuan).
        </p>
      )}
      <Link className="underline" href={`/admin/jemaat/${member.id}/pohon`}>
        Lihat pohon keluarga
      </Link>
      {!member.anonymizedAt && (
        <ul className="flex flex-wrap gap-4">
          {LETTER_KINDS.filter((k) => member[LETTER_DATE_FIELD[k]]).map((k) => (
            <li key={k}>
              <Link className="underline" href={`/admin/surat/${member.id}?jenis=${k}`}>
                Cetak {LETTER_KIND_LABELS[k].toLowerCase()}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <FamilySection memberId={member.id} family={family} options={options} canWrite={canWrite} />
      <ConsentSection
        memberId={member.id}
        consents={consents}
        child={child}
        guardians={family.parents}
        canWrite={canWrite}
      />
      {memberships.length > 0 && (
        <CrossBranch
          memberId={member.id}
          branches={branches}
          memberships={memberships}
          targets={member.archive ? [] : targets}
          today={todayWib()}
        />
      )}
      {canWrite && (
        <DevicesSection memberId={member.id} devices={devices} link={link} wa={member.wa || null} />
      )}
      {mayWrite && (
        <ArchiveSection memberId={member.id} archive={member.archive} today={todayWib()} />
      )}
      {canErase && <DataRights memberId={member.id} anonymized={Boolean(member.anonymizedAt)} />}
      {canWrite ? (
        <MemberForm member={member} households={await listHouseholds(branchId)} />
      ) : (
        <p>
          {member.anonymizedAt
            ? 'Data jemaat yang sudah dianonimkan tidak dapat diubah.'
            : member.archive
              ? 'Jemaat yang diarsipkan tidak dapat diubah. Pulihkan dulu di bagian Arsip.'
              : 'Peran Anda hanya dapat melihat data ini.'}
        </p>
      )}
    </main>
  )
}
