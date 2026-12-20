import { ROW_BTN, ROW_BTN_DANGER, DANGER_BTN } from '@/components/admin/FormParts'
import { BTN_PRIMARY, LINK_INLINE } from '@/components/ui'
import { AdminPage, NoAccess, Notice, Panel } from '@/components/admin/AdminPage'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listClosedMonths } from '@/lib/data/finance'
import { getGrants } from '@/lib/data/grants'
import {
  getQris,
  getVisibility,
  listChannels,
  listPending,
  listPendingQris,
  listSummaries,
} from '@/lib/data/giving'
import { monthLabel } from '@/lib/finance/schema'
import { VISIBILITIES, VISIBILITY_LABELS } from '@/lib/giving/schema'
import {
  decideChannelAction,
  decideQrisAction,
  proposeQrisAction,
  proposeChannelAction,
  publishSummaryAction,
  setVisibilityAction,
  unpublishSummaryAction,
} from './actions'

export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan untuk tindakan itu.',
  isian: 'Isian belum tepat. Nomor rekening hanya angka (5–25 digit); cerita maksimal 3 baris.',
  fotoalt:
    'Foto butuh deskripsi singkat (dibacakan untuk yang tidak melihat). Ringkasan belum diterbitkan.',
  'foto-format':
    'Ringkasan terbit, tetapi foto ditolak: pakai JPEG, PNG, atau WebP yang utuh (SVG tidak diterima).',
  'foto-ukuran': 'Ringkasan terbit, tetapi foto ditolak: ukuran berkas maksimal 5 MB.',
  'foto-penyimpanan':
    'Ringkasan terbit, tetapi penyimpanan berkas belum disiapkan, jadi foto belum bisa diunggah.',
  belumtutup: 'Tutup buku bulan itu dulu sebelum menerbitkan ringkasannya.',
  sendiri: 'Usulan harus disetujui admin lain, bukan pengaju.',
  qris_format: 'Teks QRIS tidak terbaca. Tempel isi lengkap hasil pindai QRIS statis gereja.',
  qris_crc: 'Teks QRIS rusak atau terpotong (kode periksa tidak cocok). Pindai ulang.',
  qris_bukan_qris: 'Ini bukan QRIS Indonesia yang punya nama merchant.',
  qris_dinamis: 'Hanya QRIS statis tanpa nominal yang bisa dipakai.',
  qris_negara: 'QRIS harus berkode negara Indonesia.',
}
const OK: Record<string, string> = {
  tampil: 'Pengaturan tampilan disimpan.',
  terbit: 'Ringkasan diterbitkan.',
  ajukan: 'Usulan terkirim. Rekening baru tampil setelah admin lain menyetujui.',
  setuju: 'Usulan disetujui dan sudah berlaku.',
  tolak: 'Usulan ditolak.',
}

export default async function PublikKeuangan({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  const canEdit = !!branchId && can(user, 'giving.edit', branchId)
  const canPublish = !!branchId && can(user, 'finance.publish', branchId)
  const canApprove = !!branchId && can(user, 'giving.approve', branchId)
  if (!branchId || !(canEdit || canPublish || canApprove)) {
    return (
      <NoAccess title="Keuangan & persembahan">
        Peran Anda belum diizinkan mengelola halaman ini.
      </NoAccess>
    )
  }
  const q = await searchParams
  const [visibility, channels, pending, summaries, closed, qris, pendingQris] = await Promise.all([
    getVisibility(branchId),
    listChannels(branchId),
    listPending(branchId),
    listSummaries(branchId, 12),
    listClosedMonths(branchId),
    getQris(branchId),
    listPendingQris(branchId),
  ])
  const published = new Set(summaries.map((s) => s.period))

  return (
    <AdminPage
      title="Keuangan & persembahan"
      back={{ href: '/admin/keuangan', label: 'Keuangan' }}
      description={
        <>
          Halaman publik{' '}
          <Link className={LINK_INLINE} href="/keuangan">
            /keuangan
          </Link>{' '}
          hanya menampilkan ringkasan yang Anda terbitkan dan cara memberi. Tidak ada data per
          orang, dan tidak pernah tampil di beranda.
        </>
      }
    >
      {q.galat && <Notice kind="error">{GALAT[q.galat] ?? 'Terjadi kesalahan.'}</Notice>}
      {q.ok && OK[q.ok] && <Notice kind="ok">{OK[q.ok]}</Notice>}

      {canApprove && (pending.length > 0 || pendingQris.length > 0) && (
        <Panel id="menunggu" title="Usulan rekening menunggu persetujuan">
          <p>Periksa nomor dan nama penerimanya dengan teliti sebelum menyetujui.</p>
          <ul className="flex flex-col gap-3">
            {pending.map((p) => (
              <li key={p.id} className="rounded-xl border border-line bg-card p-4">
                <p className="font-semibold">
                  {p.action === 'add'
                    ? 'Tambah rekening'
                    : p.action === 'replace'
                      ? 'Ganti rekening'
                      : 'Hapus rekening'}
                </p>
                {p.current && (
                  <p>
                    Sekarang: {p.current.bank} {p.current.number} a.n. {p.current.holder}
                  </p>
                )}
                {p.action !== 'remove' && (
                  <p>
                    Usulan: {p.bank} {p.number} a.n. {p.holder}
                    {p.note ? ` (${p.note})` : ''}
                  </p>
                )}
                {p.proposedBy === user.id ? (
                  <p className="text-sm">Anda yang mengajukan; admin lain yang harus menyetujui.</p>
                ) : (
                  <form action={decideChannelAction} className="mt-2 flex gap-3">
                    <input type="hidden" name="id" value={p.id} />
                    <button name="keputusan" value="setuju" type="submit" className={BTN_PRIMARY}>
                      Setujui
                    </button>
                    <button name="keputusan" value="tolak" type="submit" className={DANGER_BTN}>
                      Tolak
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <ul className="flex flex-col gap-3">
            {pendingQris.map((p) => (
              <li key={p.id} className="rounded-xl border border-line bg-card p-4">
                <p className="font-semibold">
                  {p.action === 'set' ? 'Pasang/ganti QRIS' : 'Hapus QRIS'}
                </p>
                {qris && (
                  <p>
                    Sekarang: {qris.merchant} · NMID {qris.nmid}
                  </p>
                )}
                {p.qris && (
                  <p>
                    Usulan: <strong>{p.qris.merchant}</strong>
                    {p.qris.city ? `, ${p.qris.city}` : ''} · NMID {p.qris.nmid}. Pastikan
                    penerimanya benar-benar gereja.
                  </p>
                )}
                {p.proposedBy === user.id ? (
                  <p className="text-sm">Anda yang mengajukan; admin lain yang harus menyetujui.</p>
                ) : (
                  <form action={decideQrisAction} className="mt-2 flex gap-3">
                    <input type="hidden" name="id" value={p.id} />
                    <button name="keputusan" value="setuju" type="submit" className={BTN_PRIMARY}>
                      Setujui
                    </button>
                    <button name="keputusan" value="tolak" type="submit" className={DANGER_BTN}>
                      Tolak
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-2">
        {canEdit && (
          <Panel id="tampil" title="Tampilan halaman">
            <form action={setVisibilityAction} className="flex flex-col gap-1">
              {VISIBILITIES.map((v) => (
                <label key={v} className="flex min-h-12 items-center gap-3">
                  <input
                    type="radio"
                    name="visibility"
                    value={v}
                    defaultChecked={visibility === v}
                  />
                  <span>{VISIBILITY_LABELS[v]}</span>
                </label>
              ))}
              <button type="submit" className={`${BTN_PRIMARY} self-start`}>
                Simpan
              </button>
            </form>
          </Panel>
        )}

        {canEdit && (
          <Panel id="rekening" title="Rekening persembahan">
            <p>Perubahan rekening harus disetujui admin lain sebelum tampil.</p>
            {channels.length === 0 ? (
              <p>Belum ada rekening.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {channels.map((c) => (
                  <li key={c.id} className="py-3 first:pt-0 last:pb-0">
                    <p>
                      {c.bank} {c.number} a.n. {c.holder}
                      {c.note ? ` (${c.note})` : ''}
                    </p>
                    <form action={proposeChannelAction} className="mt-2 flex flex-wrap gap-2">
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="aksi" value="remove" />
                      <button type="submit" className={ROW_BTN_DANGER}>
                        Usulkan hapus
                      </button>
                    </form>
                    <details>
                      <summary className="min-h-12 cursor-pointer py-3 font-semibold text-primary underline underline-offset-4">
                        Usulkan ganti
                      </summary>
                      <ChannelForm action="replace" id={c.id} />
                    </details>
                  </li>
                ))}
              </ul>
            )}
            <details>
              <summary className="min-h-12 cursor-pointer py-3 font-semibold text-primary underline underline-offset-4">
                Usulkan rekening baru
              </summary>
              <ChannelForm action="add" />
            </details>
          </Panel>
        )}

        {canEdit && (
          <Panel id="qris" title="QRIS">
            <p>
              {qris
                ? `Terpasang: ${qris.merchant}${qris.city ? `, ${qris.city}` : ''} · NMID ${qris.nmid}.`
                : 'Belum ada QRIS.'}{' '}
              Pindai QRIS statis gereja dengan aplikasi pemindai apa pun, lalu tempel teks hasilnya
              di bawah. Perubahan harus disetujui admin lain.
            </p>
            <form action={proposeQrisAction} className="form-grid">
              <label className="flex flex-col gap-1">
                <span className="text-sm">Teks isi QRIS (dimulai 000201…)</span>
                <textarea name="payload" rows={4} required maxLength={600} />
              </label>
              <button type="submit" className={`${BTN_PRIMARY} self-start`}>
                Ajukan QRIS
              </button>
            </form>
            {qris && (
              <form action={proposeQrisAction}>
                <input type="hidden" name="aksi" value="remove" />
                <button type="submit" className={ROW_BTN_DANGER}>
                  Usulkan hapus QRIS
                </button>
              </form>
            )}
          </Panel>
        )}

        {canPublish && (
          <Panel id="terbit" title="Ringkasan bulanan">
            <p>
              Hanya bulan yang sudah ditutup bukunya. Yang tampil: total masuk/keluar per kategori
              dan cerita Anda.
            </p>
            {closed.length === 0 ? (
              <p>Belum ada bulan yang ditutup.</p>
            ) : (
              <form action={publishSummaryAction} className="form-grid">
                <label className="flex flex-col gap-1">
                  <span className="text-sm">Bulan</span>
                  <select name="bulan">
                    {[...closed].reverse().map((m) => (
                      <option key={m} value={m}>
                        {monthLabel(m)}
                        {published.has(m) ? ' (sudah terbit, akan diganti)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-sm">
                    Cerita pemakaian (1–3 baris, tanpa nama penerima bantuan)
                  </span>
                  <textarea name="stories" rows={3} maxLength={1200} />
                </label>
                <fieldset className="form-grid rounded-xl border border-line p-3">
                  <legend className="px-1 text-sm">Foto pemakaian (opsional)</legend>
                  <label className="flex flex-col gap-1">
                    <span className="text-sm">
                      Pilih foto (JPEG, PNG, atau WebP, maksimal 5 MB)
                    </span>
                    <input type="file" name="photoFile" accept="image/jpeg,image/png,image/webp" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-sm">Deskripsi foto (wajib bila memilih foto)</span>
                    <input name="photoAlt" maxLength={160} />
                  </label>
                  <label className="flex min-h-12 items-center gap-3">
                    <input type="checkbox" name="photoRemove" className="size-6" />
                    Buang foto bulan ini
                  </label>
                  <p className="text-sm text-muted">
                    Tanpa memilih foto, foto bulan itu (bila sudah ada) tetap dipakai. Foto tampil
                    publik: jangan tampilkan wajah atau identitas penerima bantuan.
                  </p>
                </fieldset>
                <button type="submit" className={`${BTN_PRIMARY} self-start`}>
                  Terbitkan
                </button>
              </form>
            )}
            {summaries.length > 0 && (
              <ul>
                {summaries.map((s) => (
                  <li key={s.period} className="flex items-center justify-between">
                    <span>{monthLabel(s.period)}</span>
                    <form action={unpublishSummaryAction}>
                      <input type="hidden" name="bulan" value={s.period} />
                      <button type="submit" className={ROW_BTN}>
                        Tarik kembali
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </div>
    </AdminPage>
  )
}

function ChannelForm({ action, id }: { action: 'add' | 'replace'; id?: string }) {
  return (
    <form action={proposeChannelAction} className="form-grid mt-2">
      <input type="hidden" name="aksi" value={action} />
      {id && <input type="hidden" name="id" value={id} />}
      <label className="flex flex-col gap-1">
        <span className="text-sm">Bank</span>
        <input name="bank" required maxLength={40} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Nomor rekening</span>
        <input name="number" required inputMode="numeric" maxLength={30} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Atas nama</span>
        <input name="holder" required maxLength={80} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Catatan (opsional)</span>
        <input name="note" maxLength={120} />
      </label>
      <button type="submit" className={`${BTN_PRIMARY} self-start`}>
        Ajukan
      </button>
    </form>
  )
}
