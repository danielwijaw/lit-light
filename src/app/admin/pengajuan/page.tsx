import { ROW_BTN_DANGER } from '@/components/admin/FormParts'
import { BTN_PRIMARY, BTN_SECONDARY, LINK_INLINE } from '@/components/ui'
import { AdminPage, Badge, EmptyState, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { paginate } from '@/lib/pagination'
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
  searchParams: Promise<{ galat?: string; ok?: string; req?: string; cari?: string; hal?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'service_request.manage', branchId)) {
    return (
      <NoAccess title="Pengajuan layanan">
        Peran Anda belum diizinkan mengelola pengajuan layanan.
      </NoAccess>
    )
  }
  const { galat, ok, req, cari, hal } = await searchParams
  const all = await listRequests(branchId)
  const paged = paginate(all, hal)
  const items = paged.rows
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
    <AdminPage title="Pengajuan layanan">
      <p>
        Dokumen fisik (KTP, KK, surat N1–N4, surat baptis) hanya dicentang setelah diperiksa, tidak
        diunggah. Pengajuan yang ditutup dihapus otomatis setelah 90 hari.{' '}
        <Link className={LINK_INLINE} href="/admin/layanan">
          Atur jenis layanan
        </Link>
      </p>
      <Flash ok={ok && OK[ok] ? ok : undefined} galat={galat} okMap={OK} galatMap={GALAT} />
      <Panel title="Semua pengajuan" id="daftar" flush>
        {items.length === 0 ? (
          <EmptyState title="Belum ada pengajuan" />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((r) => (
              <li key={r.id}>
                <details open={req === r.id || undefined} className="group">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4 hover:bg-card/60">
                    <span className="min-w-0">
                      <span className="block font-bold">{r.typeName}</span>
                      <span className="block text-px15 text-muted">{r.applicantName}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-px14 text-muted">
                        {WAKTU.format(new Date(r.createdAt))}
                      </span>
                      <Badge
                        tone={
                          isClosed(r.status) ? 'neutral' : r.status === 'diajukan' ? 'warn' : 'ok'
                        }
                      >
                        {STATUS_LABELS[r.status]}
                      </Badge>
                      <span
                        aria-hidden="true"
                        className="text-muted transition-transform group-open:rotate-90"
                      >
                        ›
                      </span>
                    </span>
                  </summary>
                  <div className="flex flex-col gap-3 border-t border-line bg-card/40 px-5 py-4">
                    <p className="text-sm">
                      {WAKTU.format(new Date(r.createdAt))} · {STATUS_LABELS[r.status]}
                    </p>
                    <p>
                      {r.applicantName} ·{' '}
                      <a className={LINK_INLINE} href={`https://wa.me/${r.wa.replace(/\D/g, '')}`}>
                        {r.wa}
                      </a>
                    </p>
                    {r.preferredDate && <p>Diharapkan: {r.preferredDate}</p>}
                    {!isClosed(r.status) &&
                      leadTimeShort(r.preferredDate, r.createdAt, r.leadDays) && (
                        <p role="note" className="rounded-xl bg-amber-100 p-3 text-amber-900">
                          Tanggal harapan kurang dari {r.leadDays} hari sejak diajukan (batas
                          layanan ini).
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
                            Anak belum bisa masuk family tree: tautkan pemohon ke jemaat (orang
                            tuanya) dulu, lalu buka pengajuan ini lagi.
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
                            Pratinjau: tambahkan <strong>{p.childName}</strong> (lahir {p.bornOn})
                            sebagai anak kandung <strong>{p.parentName}</strong>
                            {p.household ? ', serumah dengan orang tuanya' : ''}. Tanpa nomor
                            kontak.
                          </p>
                          <button type="submit" className={`${BTN_PRIMARY} self-start`}>
                            Tambahkan ke family tree
                          </button>
                        </form>
                      )
                    })()}
                    {r.status === 'selesai' && r.memberId && r.kind in LETTER_DATE_FIELD && (
                      <Link
                        className={LINK_INLINE}
                        href={`/admin/surat/${r.memberId}?jenis=${r.kind}`}
                      >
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
                            <button type="submit" className={ROW_BTN_DANGER}>
                              Lepas tautan
                            </button>
                          </form>
                        ) : (
                          <form method="get" className="flex gap-2">
                            <input type="hidden" name="req" value={r.id} />
                            {hal && <input type="hidden" name="hal" value={paged.page} />}
                            <input
                              name="cari"
                              required
                              minLength={2}
                              maxLength={60}
                              placeholder="Cari nama jemaat"
                              className={field}
                            />
                            <button type="submit" className={BTN_SECONDARY}>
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
                      <button type="submit" className={`${BTN_SECONDARY} self-start`}>
                        Simpan catatan
                      </button>
                    </form>
                    {!isClosed(r.status) && (
                      <form
                        action={setRequestStatusAction}
                        className="flex flex-wrap items-end gap-2"
                      >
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
                        <button type="submit" className={BTN_PRIMARY}>
                          Simpan status
                        </button>
                      </form>
                    )}
                    <a
                      className={`${BTN_SECONDARY} self-start`}
                      href={`https://wa.me/${r.wa.replace(/\D/g, '')}?text=${encodeURIComponent(
                        `Salam, pengajuan ${r.typeName} Anda kini berstatus ${STATUS_LABELS[r.status]}${
                          r.status === 'dijadwalkan' && r.scheduledOn ? ` (${r.scheduledOn})` : ''
                        }.`,
                      )}`}
                    >
                      Kabari lewat WhatsApp
                    </a>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
        <AdminPagination
          paged={paged}
          href={(n) => (n === 1 ? '/admin/pengajuan' : `/admin/pengajuan?hal=${n}`)}
          noun="pengajuan"
        />
      </Panel>
    </AdminPage>
  )
}
