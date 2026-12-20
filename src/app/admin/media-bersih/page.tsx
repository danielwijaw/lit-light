import { redirect } from 'next/navigation'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listMarkedMedia } from '@/lib/data/media'
import { GRACE_MS } from '@/lib/media/sweep'
import { AdminPage, EmptyState, NoAccess, Panel } from '@/components/admin/AdminPage'
import { DataTable } from '@/components/admin/DataTable'
import { ROW_BTN } from '@/components/admin/FormParts'

export const instant = false
export const metadata = { title: 'Gambar tak terpakai' }

const fmt = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' })
const kb = (n: number) => `${Math.max(1, Math.round(n / 1024))} KB`

export default async function MediaBersihPage() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  if (!can({ grants }, 'user.manage', null)) {
    return <NoAccess title="Gambar tak terpakai">Halaman ini hanya untuk Admin Gereja.</NoAccess>
  }
  const items = await listMarkedMedia()
  return (
    <AdminPage
      title="Gambar tak terpakai"
      description="Setiap 3 hari, gambar yang diunggah tapi tidak dipakai di mana pun ditandai, lalu dihapus 3 hari kemudian. Bila gambar dipakai lagi sebelum itu, tandanya dilepas otomatis. Unduh di sini bila Anda ingin menyimpan salinannya."
    >
      <Panel flush>
        <DataTable
          caption="Gambar tak terpakai"
          rows={items}
          rowKey={(m) => m.id}
          empty={<EmptyState title="Tidak ada gambar yang menunggu dihapus" />}
          columns={[
            {
              key: 'img',
              header: 'Gambar',
              primary: true,
              cell: (m) => (
                // eslint-disable-next-line @next/next/no-img-element -- berkas dilayani rute /media sendiri
                <img
                  src={`/media/${m.id}`}
                  alt=""
                  width={56}
                  height={56}
                  className="size-14 rounded-lg object-cover"
                />
              ),
            },
            { key: 'size', header: 'Ukuran', cell: (m) => kb(m.bytes) },
            {
              key: 'del',
              header: 'Dihapus sekitar',
              cell: (m) => fmt.format(new Date(m.markedAt.getTime() + GRACE_MS)),
            },
            {
              key: 'act',
              header: '',
              align: 'right',
              cell: (m) => (
                <a className={ROW_BTN} href={`/admin/media-bersih/${m.id}`}>
                  Unduh
                </a>
              ),
            },
          ]}
        />
      </Panel>
    </AdminPage>
  )
}
