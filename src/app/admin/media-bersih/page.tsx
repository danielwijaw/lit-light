import Link from 'next/link'
import { redirect } from 'next/navigation'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listMarkedMedia } from '@/lib/data/media'
import { GRACE_MS } from '@/lib/media/sweep'

export const instant = false
export const metadata = { title: 'Gambar tak terpakai — Lit Light' }

const fmt = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' })
const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))} KB`

export default async function MediaBersihPage() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  if (!can({ grants }, 'user.manage', null)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <p>Halaman ini hanya untuk Admin Gereja.</p>
        <Link className="underline" href="/admin">
          Kembali ke dasbor
        </Link>
      </main>
    )
  }
  const items = await listMarkedMedia()
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Gambar tak terpakai</h1>
      <p>
        Setiap 3 hari, gambar yang diunggah tapi tidak dipakai di mana pun ditandai, lalu dihapus 3
        hari kemudian. Bila gambar dipakai lagi sebelum itu, tandanya dilepas otomatis. Unduh di
        sini bila Anda ingin menyimpan salinannya.
      </p>
      {items.length === 0 ? (
        <p>Tidak ada gambar yang menunggu dihapus.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((m) => (
            <li key={m.id} className="flex items-center gap-4 rounded-lg border p-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- berkas dilayani rute /media sendiri */}
              <img
                src={`/media/${m.id}`}
                alt=""
                width={72}
                height={72}
                className="size-[72px] object-cover"
              />
              <div className="flex-1">
                <p>{kb(m.bytes)}</p>
                <p className="text-sm">
                  Dihapus sekitar {fmt.format(new Date(m.markedAt.getTime() + GRACE_MS))}
                </p>
              </div>
              <a className="min-h-12 underline" href={`/admin/media-bersih/${m.id}`}>
                Unduh
              </a>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
