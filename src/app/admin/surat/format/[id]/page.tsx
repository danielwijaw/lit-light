import { notFound, redirect } from 'next/navigation'
import { AdminPage, Badge, NoAccess, Notice, Panel } from '@/components/admin/AdminPage'
import { DangerZone, DANGER_BTN } from '@/components/admin/FormParts'
import { BTN_SECONDARY } from '@/components/ui'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getChurchProfile } from '@/lib/data/church'
import { getGrants } from '@/lib/data/grants'
import { getFormat } from '@/lib/data/letters'
import { sampleVars } from '@/lib/letters/render'
import { LetterPaper } from '../../LetterPaper'
import { copyFormatAction, deleteFormatAction, saveFormatAction } from '../actions'
import { FormatEditor } from '../FormatEditor'
import { GALAT } from '../messages'

export const instant = false
export const metadata = { title: 'Format surat' }

export default async function DetailFormat({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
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
  const { id } = await params
  const { galat, ok } = await searchParams
  const [format, church] = await Promise.all([getFormat(id), getChurchProfile()])
  if (!format) notFound()
  const editable = can({ grants }, 'member.write', null) && !format.builtin
  const logoUrl = church?.logoMediaId ? `/media/${church.logoMediaId}` : null

  return (
    <AdminPage
      title={editable ? `Ubah format: ${format.name}` : `Pratinjau: ${format.name}`}
      description={
        format.builtin
          ? 'Format bawaan tidak bisa diubah. Salin dulu untuk menyesuaikannya.'
          : undefined
      }
      back={{ href: '/admin/surat/format', label: 'Format surat' }}
      actions={
        can({ grants }, 'member.write', null) ? (
          <form action={copyFormatAction}>
            <input type="hidden" name="id" value={format.id} />
            <button type="submit" className={BTN_SECONDARY}>
              Salin format ini
            </button>
          </form>
        ) : undefined
      }
    >
      {galat && <Notice kind="error">{GALAT[galat] ?? 'Terjadi kesalahan.'}</Notice>}
      {ok === 'salin' && <Notice kind="ok">Format disalin. Sesuaikan isinya di bawah.</Notice>}
      {editable ? (
        <>
          <FormatEditor
            format={format}
            action={saveFormatAction}
            church={church ? { name: church.name, city: church.city } : null}
            logoUrl={logoUrl}
          />
          <DangerZone
            title="Hapus format"
            description="Format ini tidak bisa dipakai lagi setelah dihapus."
          >
            <form action={deleteFormatAction}>
              <input type="hidden" name="id" value={format.id} />
              <button type="submit" className={DANGER_BTN}>
                Hapus format
              </button>
            </form>
          </DangerZone>
        </>
      ) : (
        <Panel
          title="Pratinjau (data contoh)"
          actions={<Badge>{format.builtin ? 'Bawaan' : 'Buatan gereja'}</Badge>}
        >
          <LetterPaper
            format={format}
            vars={sampleVars(church ? { name: church.name, city: church.city } : null)}
            signer="Nama Penandatangan"
            signerTitle={format.signerTitle}
            logoUrl={logoUrl}
          />
        </Panel>
      )}
    </AdminPage>
  )
}
