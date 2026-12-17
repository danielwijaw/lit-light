import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { COLUMNS, MAX_ROWS, TEMPLATE } from '@/lib/members/import'
import { ImportForm } from './ImportForm'

export const instant = false

export default async function ImporJemaat() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'member.write', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Impor jemaat</h1>
        <p>Peran Anda belum diizinkan mengimpor jemaat.</p>
      </main>
    )
  }
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <Link className="underline" href="/admin/jemaat">
        Kembali ke daftar
      </Link>
      <h1 className="text-2xl font-semibold text-primary">Impor jemaat dari CSV</h1>
      <section aria-labelledby="aturan" className="flex flex-col gap-2">
        <h2 id="aturan" className="text-xl font-semibold">
          Cara memakai
        </h2>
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
      </section>
      <ImportForm template={TEMPLATE.replaceAll('\r\n', '\n')} />
    </main>
  )
}
