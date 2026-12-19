import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { searchMembers } from '@/lib/data/members'
import { childPreview } from '@/lib/data/service-child'
import { listRequests } from '@/lib/data/services'
import { LETTER_DATE_FIELD } from '@/lib/letters/schema'
import {
  isClosed,
  KIND_LABELS,
  leadTimeShort,
  NEXT_STATUS,
  STATUS_LABELS,
} from '@/lib/services/schema'
import {
  addChildAction,
  linkRequestMemberAction,
  saveRequestNotesAction,
  setRequestStatusAction,
} from './actions'

// Memuat data pemohon: per permintaan, tanpa cache bersama.
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengelola pengajuan layanan.',
  isian: 'Perubahan tidak dapat diproses.',
  tanggal: 'Status "Dijadwalkan" wajib memakai tanggal.',
  anak: 'Anak belum bisa ditambahkan. Pastikan pengajuan Selesai dan orang tua sudah tertaut ke jemaat.',
}
const OK: Record<string, string> = {
  jemaat: 'Selesai. Tanggalnya sudah dicatat di data jemaat.',
  sudahada: 'Selesai. Data jemaat sudah punya tanggal itu, jadi tidak diubah.',
  selesai: 'Selesai.',
  anak: 'Anak sudah ditambahkan ke family tree orang tuanya.',
  anakada: 'Anak itu sudah ada di family tree, jadi tidak ditambahkan lagi.',
}
const WAKTU = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
})
const field = 'min-h-12 rounded-xl border border-primary/40 bg-card px-3'

export default async function AntreanPengajuan({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string; req?: string; cari?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'service_request.manage', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Pengajuan layanan</h1>
        <p>Peran Anda belum diizinkan mengelola pengajuan layanan.</p>
      </main>
    )
  }
  const { galat, ok, req, cari } = await searchParams
  const items = await listRequests(branchId)
  // Pratinjau anak (D-73) hanya untuk pengajuan jenis anak yang sudah Selesai.
  const previews = new Map(
    await Promise.all(
      items
        .filter((r) => r.kind === 'anak' && r.status === 'selesai')
        .map(async (r) => [r.id, await childPreview(branchId, r.id)] as const),
    ),
  )
  const found =
    req && cari && cari.trim().length >= 2 ? await searchMembers(branchId, cari.trim()) : []

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Pengajuan layanan</h1>
      <p>
        Dokumen fisik (KTP, KK, surat N1–N4, surat baptis) hanya dicentang setelah diperiksa, tidak
        diunggah. Pengajuan yang ditutup dihapus otomatis setelah 90 hari.{' '}
        <Link className="underline" href="/admin/layanan">
          Atur jenis layanan
        </Link>
      </p>
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      {ok && OK[ok] && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[ok]}
        </p>
      )}
      {items.length === 0 ? (
        <p>Belum ada pengajuan.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((r) => (
            <li key={r.id} className="flex flex-col gap-3 rounded-2xl bg-card p-4">
              <p className="text-sm">
                {WAKTU.format(new Date(r.createdAt))} · {STATUS_LABELS[r.status]}
              </p>
              <p className="text-lg font-semibold">{r.typeName}</p>
              <p>
                {r.applicantName} ·{' '}
                <a className="underline" href={`https://wa.me/${r.wa.replace(/\D/g, '')}`}>
                  {r.wa}
                </a>
              </p>
              {r.preferredDate && <p>Diharapkan: {r.preferredDate}</p>}
              {!isClosed(r.status) && leadTimeShort(r.preferredDate, r.createdAt, r.leadDays) && (
                <p role="note" className="rounded-xl bg-amber-100 p-3 text-amber-900">
                  Tanggal harapan kurang dari {r.leadDays} hari sejak diajukan (batas layanan ini).
                </p>
              )}
              {r.scheduledOn && <p>Dijadwalkan: {r.scheduledOn}</p>}
              {r.answers.map((a) => (
                <p key={a.q}>
                  <span className="text-sm">{a.q}</span>
                  <br />
                  {a.a || '—'}
                </p>
              ))}
              {r.details && <p>{r.details}</p>}
              {r.child && (
                <p>
                  <span className="text-sm">Data anak</span>
                  <br />
                  {r.child.name} · lahir {r.child.bornOn}
                </p>
              )}
              {(() => {
                const p = previews.get(r.id)
                if (!p || p.state === 'not_applicable' || p.state === 'not_done') return null
                if (p.state === 'no_parent')
                  return (
                    <p role="note" className="rounded-xl bg-amber-100 p-3 text-amber-900">
                      Anak belum bisa masuk family tree: tautkan pemohon ke jemaat (orang tuanya)
                      dulu, lalu buka pengajuan ini lagi.
                    </p>
                  )
                if (!('childName' in p)) return null
                if (p.state === 'exists')
                  return <p role="note">Anak ini sudah ada di family tree {p.parentName}.</p>
                return (
                  <form
                    action={addChildAction}
                    className="flex flex-col gap-2 rounded-xl border border-primary/40 p-3"
                  >
                    <input type="hidden" name="id" value={r.id} />
                    <p>
                      Pratinjau: tambahkan <strong>{p.childName}</strong> (lahir {p.bornOn}) sebagai
                      anak kandung <strong>{p.parentName}</strong>
                      {p.household ? ', serumah dengan orang tuanya' : ''}. Tanpa nomor kontak.
                    </p>
                    <button
                      type="submit"
                      className="min-h-12 self-start rounded-xl bg-primary px-6 text-on-primary"
                    >
                      Tambahkan ke family tree
                    </button>
                  </form>
                )
              })()}
              {r.status === 'selesai' && r.memberId && r.kind in LETTER_DATE_FIELD && (
                <Link className="underline" href={`/admin/surat/${r.memberId}?jenis=${r.kind}`}>
                  Cetak surat
                </Link>
              )}
              {r.kind !== 'lainnya' && !isClosed(r.status) && (
                <div className="flex flex-col gap-2">
                  <p className="text-sm">
                    {r.memberId
                      ? r.kind === 'anak'
                        ? 'Tertaut ke jemaat (orang tua). Setelah Selesai, pratinjau anak muncul di sini.'
                        : `Tertaut ke jemaat. ${KIND_LABELS[r.kind]} saat selesai.`
                      : `Tautkan ke jemaat (orang tua) agar saat selesai: ${KIND_LABELS[r.kind].toLowerCase()}.`}
                  </p>
                  {r.memberId ? (
                    <form action={linkRequestMemberAction}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="memberId" value="" />
                      <button
                        type="submit"
                        className="min-h-12 rounded-xl border border-primary px-6"
                      >
                        Lepas tautan
                      </button>
                    </form>
                  ) : (
                    <form method="get" className="flex gap-2">
                      <input type="hidden" name="req" value={r.id} />
                      <input
                        name="cari"
                        required
                        minLength={2}
                        maxLength={60}
                        placeholder="Cari nama jemaat"
                        className={field}
                      />
                      <button
                        type="submit"
                        className="min-h-12 rounded-xl border border-primary px-6"
                      >
                        Cari
                      </button>
                    </form>
                  )}
                  {req === r.id &&
                    found.slice(0, 8).map((m) => (
                      <form key={m.id} action={linkRequestMemberAction}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="memberId" value={m.id} />
                        <button
                          type="submit"
                          className="min-h-12 w-full rounded-xl bg-card px-4 text-left underline"
                        >
                          Tautkan: {m.fullName}
                          {m.householdName ? ` (${m.householdName})` : ''}
                        </button>
                      </form>
                    ))}
                </div>
              )}
              <form action={saveRequestNotesAction} className="flex flex-col gap-2">
                <input type="hidden" name="id" value={r.id} />
                {r.checklist.map((c, i) => (
                  <label key={c} className="flex min-h-12 items-center gap-3">
                    <input
                      type="checkbox"
                      name="checked"
                      value={i}
                      defaultChecked={r.checked.includes(i)}
                      className="size-6"
                    />
                    {c}
                  </label>
                ))}
                <label className="flex flex-col gap-1">
                  <span className="text-sm">Catatan internal</span>
                  <textarea
                    name="note"
                    rows={2}
                    maxLength={1000}
                    defaultValue={r.note}
                    className={field}
                  />
                </label>
                <button
                  type="submit"
                  className="min-h-12 self-start rounded-xl border border-primary px-6"
                >
                  Simpan catatan
                </button>
              </form>
              {!isClosed(r.status) && (
                <form action={setRequestStatusAction} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <label className="flex flex-col gap-1">
                    <span className="text-sm">Ubah status</span>
                    <select name="status" className={field}>
                      {NEXT_STATUS[r.status].map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-sm">Tanggal (untuk Dijadwalkan)</span>
                    <input name="scheduledOn" type="date" className={field} />
                  </label>
                  <button
                    type="submit"
                    className="min-h-12 rounded-xl bg-primary px-6 text-on-primary"
                  >
                    Simpan status
                  </button>
                </form>
              )}
              <a
                className="min-h-12 self-start rounded-xl border border-primary px-6 py-3"
                href={`https://wa.me/${r.wa.replace(/\D/g, '')}?text=${encodeURIComponent(
                  `Salam, pengajuan ${r.typeName} Anda kini berstatus ${STATUS_LABELS[r.status]}${
                    r.status === 'dijadwalkan' && r.scheduledOn ? ` (${r.scheduledOn})` : ''
                  }.`,
                )}`}
              >
                Kabari lewat WhatsApp
              </a>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
