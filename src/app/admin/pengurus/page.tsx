import Link from 'next/link'
import { redirect } from 'next/navigation'
import { can, ROLE_LABELS } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listBranches } from '@/lib/data/branches'
import { getGrants, listStaff } from '@/lib/data/grants'
import { setStaffDisabledAction } from './actions'
import { CreateStaffForm, ResetPasswordForm } from './PengurusForms'
import { AdminPage, Badge, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { DataTable } from '@/components/admin/DataTable'
import { LINK_INLINE } from '@/components/ui'
import { ROW_BTN, ROW_BTN_DANGER } from '@/components/admin/FormParts'

export const instant = false
export const metadata = { title: 'Akun pengurus' }

const OK: Record<string, string> = {
  nonaktif: 'Akun dinonaktifkan; semua sesinya berakhir.',
  aktif: 'Akun diaktifkan lagi.',
}
const GALAT: Record<string, string> = {
  izin: 'Anda tidak punya izin untuk ini.',
  akun: 'Akun tidak ditemukan.',
  self: 'Akun Anda sendiri tidak bisa dinonaktifkan di sini.',
  last_admin: 'Ini Admin Gereja aktif terakhir. Beri peran itu ke akun lain dulu.',
}

export default async function PengurusPage({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  if (!can({ grants }, 'user.manage', null)) {
    return <NoAccess title="Akun pengurus">Pengaturan ini hanya untuk Admin Gereja.</NoAccess>
  }
  const { galat, ok } = await searchParams
  const [staff, branches] = await Promise.all([listStaff(), listBranches()])
  const branchName = (id: string | null) =>
    id === null ? 'Semua cabang' : (branches.find((b) => b.id === id)?.name ?? 'Cabang lain')

  return (
    <AdminPage
      title="Akun pengurus"
      description={
        <>
          Buat akun, reset sandi yang lupa, atau nonaktifkan akun yang tidak lagi bertugas. Sandi
          sementara diberikan langsung ke orangnya (tanpa email atau WhatsApp). Peran diatur di{' '}
          <Link className={LINK_INLINE} href="/admin/peran">
            Peran pengurus
          </Link>
          .
        </>
      }
    >
      <Flash
        ok={ok}
        galat={galat && GALAT[galat] ? galat : galat && 'akun'}
        okMap={OK}
        galatMap={GALAT}
      />
      <Panel title="Buat akun baru" id="baru">
        <CreateStaffForm />
      </Panel>
      <Panel title="Semua akun" id="daftar" flush>
        <DataTable
          caption="Akun pengurus"
          rows={staff}
          rowKey={(m) => m.userId}
          columns={[
            {
              key: 'nama',
              header: 'Akun',
              primary: true,
              cell: (m) => (
                <>
                  {m.name}
                  {m.userId === session.user.id && ' (Anda)'}
                  <span className="block text-px14 font-normal text-muted">
                    {m.username ? `Nama pengguna: ${m.username}` : `Masuk dengan email: ${m.email}`}
                  </span>
                </>
              ),
            },
            {
              key: 'peran',
              header: 'Peran',
              cell: (m) =>
                m.grants.length === 0
                  ? 'Belum memegang peran.'
                  : m.grants
                      .map((g) => `${ROLE_LABELS[g.role]} · ${branchName(g.branchId)}`)
                      .join('; '),
            },
            {
              key: 'status',
              header: 'Status',
              cell: (m) => (
                <span className="flex flex-wrap gap-1.5">
                  {m.disabled ? (
                    <Badge tone="danger">Nonaktif</Badge>
                  ) : (
                    <Badge tone="ok">Aktif</Badge>
                  )}
                  {m.mustChangePassword && <Badge tone="warn">Belum ganti sandi sementara</Badge>}
                </span>
              ),
            },
            {
              key: 'aksi',
              header: 'Aksi',
              align: 'right',
              cell: (m) => (
                <div className="flex flex-wrap items-start justify-end gap-2">
                  {!m.disabled && <ResetPasswordForm userId={m.userId} name={m.name} />}
                  {(m.userId !== session.user.id || m.disabled) && (
                    <form action={setStaffDisabledAction}>
                      <input type="hidden" name="userId" value={m.userId} />
                      <input type="hidden" name="disable" value={m.disabled ? '0' : '1'} />
                      <button
                        type="submit"
                        aria-label={`${m.disabled ? 'Aktifkan' : 'Nonaktifkan'} ${m.name}`}
                        className={m.disabled ? ROW_BTN : ROW_BTN_DANGER}
                      >
                        {m.disabled ? 'Aktifkan' : 'Nonaktifkan'}
                      </button>
                    </form>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Panel>
    </AdminPage>
  )
}
