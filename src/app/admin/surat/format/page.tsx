import { redirect } from 'next/navigation'
import { AdminPage, Badge, NoAccess, Notice, Panel } from '@/components/admin/AdminPage'
import { DataTable } from '@/components/admin/DataTable'
import { ROW_BTN, RowLink } from '@/components/admin/FormParts'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listFormats } from '@/lib/data/letters'
import { LETTER_KIND_LABELS } from '@/lib/letters/schema'
import { copyFormatAction } from './actions'
import { GALAT, OK } from './messages'

export const instant = false
export const metadata = { title: 'Format surat' }

export default async function FormatSurat({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  const branchId = await managedBranchId(grants)
  if (!branchId || !can({ grants }, 'member.read', branchId)) {
    return (
      <NoAccess title="Format surat">Peran Anda belum diizinkan melihat format surat.</NoAccess>
    )
  }
  const mayEdit = can({ grants }, 'member.write', null)
  const { galat, ok } = await searchParams
  const formats = await listFormats()
  return (
    <AdminPage
      title="Format surat"
      description={
        <>
          Format bawaan tidak bisa diubah, tapi bisa disalin lalu disesuaikan. Di isi surat, tulis
          penanda seperti <code>{'{{nama}}'}</code>; penanda diisi dari data jemaat saat dicetak.
          Buka “Pratinjau” untuk melihat tampilan suratnya.
        </>
      }
    >
      {galat && <Notice kind="error">{GALAT[galat] ?? 'Terjadi kesalahan.'}</Notice>}
      {ok && OK[ok] && <Notice kind="ok">{OK[ok]}</Notice>}
      <Panel flush>
        <DataTable
          caption="Format surat"
          rows={formats}
          rowKey={(f) => f.id}
          columns={[
            { key: 'name', header: 'Nama format', primary: true, cell: (f) => f.name },
            { key: 'kind', header: 'Jenis', cell: (f) => LETTER_KIND_LABELS[f.kind] },
            { key: 'paper', header: 'Kertas', cell: (f) => f.paper },
            {
              key: 'src',
              header: 'Sumber',
              cell: (f) =>
                f.builtin ? <Badge>Bawaan</Badge> : <Badge tone="ok">Buatan gereja</Badge>,
            },
            {
              key: 'act',
              header: '',
              align: 'right',
              cell: (f) => (
                <span className="flex justify-end gap-2">
                  <RowLink href={`/admin/surat/format/${f.id}`}>
                    {mayEdit && !f.builtin ? 'Ubah' : 'Pratinjau'}
                  </RowLink>
                  {mayEdit && (
                    <form action={copyFormatAction}>
                      <input type="hidden" name="id" value={f.id} />
                      <button type="submit" className={ROW_BTN}>
                        Salin
                      </button>
                    </form>
                  )}
                </span>
              ),
            },
          ]}
        />
      </Panel>
    </AdminPage>
  )
}
