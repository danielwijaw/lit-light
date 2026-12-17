import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listOpenPrayer } from '@/lib/data/prayer'
import { PRAYER_STATUS_LABELS, PRAYER_STATUSES } from '@/lib/prayer/schema'
import { deletePrayerAction, setBulletinTextAction, setPrayerStatusAction } from './actions'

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
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'prayer.read', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Permohonan doa</h1>
        <p>Peran Anda belum diizinkan membaca permohonan doa.</p>
      </main>
    )
  }

  const { galat } = await searchParams
  const items = await listOpenPrayer(branchId)

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Permohonan doa</h1>
      <p>Isi permohonan bersifat pribadi. Yang ditutup dihapus otomatis setelah 90 hari.</p>
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      {items.length === 0 ? (
        <p>Belum ada permohonan yang menunggu.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 rounded-2xl bg-card p-4">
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
                  className="inline-flex min-h-12 items-center self-start rounded-xl border border-primary px-5"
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
                  <button
                    type="submit"
                    className="min-h-12 self-start rounded-xl border border-primary px-5"
                  >
                    Simpan untuk warta
                  </button>
                </form>
              )}
              <form action={setPrayerStatusAction} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={p.id} />
                {PRAYER_STATUSES.filter((s) => s !== p.status).map((s) => (
                  <button
                    key={s}
                    type="submit"
                    name="status"
                    value={s}
                    className="min-h-12 rounded-xl border border-primary px-5"
                  >
                    Tandai: {PRAYER_STATUS_LABELS[s]}
                  </button>
                ))}
              </form>
              <form action={deletePrayerAction}>
                <input type="hidden" name="id" value={p.id} />
                <button type="submit" className="min-h-12 rounded-xl px-5 text-red-800 underline">
                  Hapus sekarang
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
