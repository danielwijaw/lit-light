import { ROW_BTN_DANGER } from '@/components/admin/FormParts'
import { BTN_SECONDARY } from '@/components/ui'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listOpenPrayer } from '@/lib/data/prayer'
import { PRAYER_STATUS_LABELS, PRAYER_STATUSES } from '@/lib/prayer/schema'
import { deletePrayerAction, setBulletinTextAction, setPrayerStatusAction } from './actions'
import { AdminPage, EmptyState, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { paginate } from '@/lib/pagination'

// Memuat isi permohonan doa (data kesehatan): per permintaan, tanpa cache bersama.
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan membaca permohonan doa.',
  isian: 'Perubahan tidak dapat diproses.',
  teks: 'Teks pokok doa terlalu panjang (maks. 160 huruf) atau memuat nomor.',
}
const WAKTU = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
})

export default async function AntreanDoa({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; hal?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'prayer.read', branchId)) {
    return (
      <NoAccess title="Permohonan doa">Peran Anda belum diizinkan membaca permohonan doa.</NoAccess>
    )
  }

  const { galat, hal } = await searchParams
  const paged = paginate(await listOpenPrayer(branchId), hal)
  const items = paged.rows

  return (
    <AdminPage
      title="Permohonan doa"
      description="Isi permohonan bersifat pribadi. Yang ditutup dihapus otomatis setelah 90 hari."
    >
      <Flash galat={galat} galatMap={GALAT} />
      <Panel title="Menunggu didoakan" id="daftar" flush>
        {items.length === 0 ? (
          <EmptyState title="Belum ada permohonan yang menunggu" />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 px-5 py-4">
                <p className="text-sm">
                  {p.name ?? 'Tanpa nama'} · {PRAYER_STATUS_LABELS[p.status]} · masuk{' '}
                  {WAKTU.format(new Date(p.createdAt))}
                  {p.shareInBulletin && ' · boleh masuk pokok doa warta'}
                </p>
                <p className="whitespace-pre-line text-lg">{p.body}</p>
                {p.wa && (
                  <a
                    href={`https://wa.me/${p.wa}`}
                    rel="noopener noreferrer"
                    className={`${BTN_SECONDARY} self-start`}
                  >
                    Hubungi lewat WhatsApp
                  </a>
                )}
                {p.shareInBulletin && (
                  <form action={setBulletinTextAction} className="flex flex-col gap-2">
                    <input type="hidden" name="id" value={p.id} />
                    <label className="flex flex-col gap-1">
                      <span className="text-sm">
                        Pokok doa untuk warta publik (tanpa nama, penyakit, atau detail pribadi;
                        kosongkan untuk tidak menampilkan)
                      </span>
                      <input
                        name="text"
                        maxLength={160}
                        defaultValue={p.bulletinText ?? ''}
                        className="min-h-12 rounded-xl border border-primary/40 bg-surface px-3"
                      />
                    </label>
                    <button type="submit" className={`${BTN_SECONDARY} self-start`}>
                      Simpan untuk warta
                    </button>
                  </form>
                )}
                <form action={setPrayerStatusAction} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={p.id} />
                  {PRAYER_STATUSES.filter((s) => s !== p.status).map((s) => (
                    <button key={s} type="submit" name="status" value={s} className={BTN_SECONDARY}>
                      Tandai: {PRAYER_STATUS_LABELS[s]}
                    </button>
                  ))}
                </form>
                <form action={deletePrayerAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <button type="submit" className={ROW_BTN_DANGER}>
                    Hapus sekarang
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <AdminPagination
          paged={paged}
          href={(n) => (n === 1 ? '/admin/doa' : `/admin/doa?hal=${n}`)}
          noun="permohonan"
        />
      </Panel>
    </AdminPage>
  )
}
