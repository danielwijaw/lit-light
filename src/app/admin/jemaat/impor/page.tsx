import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { COLUMNS, MAX_ROWS, TEMPLATE } from '@/lib/members/import'
import { ImportForm } from './ImportForm'
import { AdminPage, NoAccess, Panel } from '@/components/admin/AdminPage'

export const instant = false

export default async function ImporJemaat() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'member.write', branchId)) {
    return <NoAccess title="Impor jemaat">Peran Anda belum diizinkan mengimpor jemaat.</NoAccess>
  }
  return (
    <AdminPage
      title="Impor jemaat dari CSV"

      back={{ href: '/admin/jemaat', label: 'Kembali ke daftar' }}
    >
      <Panel id="aturan" title="Cara memakai">
        <ol className="list-decimal pl-6">
          <li>
            Dari Excel atau Google Sheets, simpan sebagai CSV. Baris pertama adalah judul kolom.
          </li>
          <li>
            Wajib ada kolom <code>nama_lengkap</code>. Kolom lain boleh dikosongkan atau
            dihilangkan.
          </li>
          <li>
            Tekan “Periksa dulu” untuk melihat baris yang bermasalah. Belum ada yang disimpan sampai
            Anda menekan “Impor”.
          </li>
          <li>
            Maksimal {MAX_ROWS} baris sekali impor. Yang sudah ada (nama dan tanggal lahir sama)
            dilewati.
          </li>
          <li>
            Jangan sertakan NIK, nomor KK, atau KTP. Kolom itu tidak dikenal dan akan ditolak.
          </li>
        </ol>
        <p>
          Kolom: <code>{COLUMNS.join(', ')}</code>. Tanggal lahir boleh sebagian (
          <code>1980-08-17</code>, <code>1980-08</code>, <code>1980</code>, <code>--08-17</code>)
          atau <code>17/08/1980</code>. Baris dengan <code>rumah_tangga</code> yang sama masuk satu
          rumah tangga.
        </p>
      </Panel>
      <ImportForm template={TEMPLATE.replaceAll('\r\n', '\n')} />
    </AdminPage>
  )
}
