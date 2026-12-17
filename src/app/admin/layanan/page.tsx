import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listTypes, type ServiceType } from '@/lib/data/services'
import { KIND_LABELS, TYPE_KINDS } from '@/lib/services/schema'
import {
  createTypeAction,
  deleteTypeAction,
  seedTypesAction,
  toggleTypeAction,
  updateTypeAction,
} from './actions'

export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengatur jenis layanan.',
  isian: 'Isian belum tepat atau jenis tidak ditemukan.',
  ada: 'Nama jenis layanan itu sudah ada.',
  dipakai: 'Jenis ini sudah punya pengajuan. Nonaktifkan saja agar tidak muncul di formulir.',
}
const field = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-3'

function TypeFields({ t }: { t?: ServiceType }) {
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Nama layanan</span>
        <input name="name" required maxLength={60} defaultValue={t?.name} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Deskripsi singkat</span>
        <input name="description" maxLength={300} defaultValue={t?.description} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Ajukan paling lambat (hari sebelumnya)</span>
        <input
          name="leadDays"
          type="number"
          min={0}
          max={365}
          required
          defaultValue={t?.leadDays ?? 14}
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">
          Syarat yang dicentang pengurus (satu per baris, tanpa unggah dokumen)
        </span>
        <textarea
          name="checklist"
          rows={3}
          defaultValue={t?.checklist.join('\n')}
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Pertanyaan tambahan di formulir (satu per baris, maks. 6)</span>
        <textarea
          name="questions"
          rows={3}
          defaultValue={t?.questions.join('\n')}
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Saat selesai dan ditautkan ke jemaat</span>
        <select name="kind" defaultValue={t?.kind ?? 'lainnya'} className={field}>
          {TYPE_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
    </>
  )
}

export default async function JenisLayanan({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'service_request.manage', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Jenis layanan</h1>
        <p>Peran Anda belum diizinkan mengatur jenis layanan.</p>
      </main>
    )
  }
  const { galat } = await searchParams
  const types = await listTypes(branchId)

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Jenis layanan</h1>
      <p>
        Yang aktif muncul di halaman publik{' '}
        <Link className="underline" href="/ajukan">
          /ajukan
        </Link>
        .{' '}
        <Link className="underline" href="/admin/pengajuan">
          Lihat pengajuan masuk
        </Link>
      </p>
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      <form action={seedTypesAction}>
        <button type="submit" className="min-h-12 rounded-xl border border-primary px-6">
          Tambahkan contoh layanan (baptis, nikah, dll.)
        </button>
      </form>
      <ul className="flex flex-col gap-4">
        {types.map((t) => (
          <li key={t.id} className="rounded-2xl bg-card p-4">
            <details>
              <summary className="min-h-12 cursor-pointer text-lg font-semibold">
                {t.name} {t.active ? '' : '(nonaktif)'}
              </summary>
              <form action={updateTypeAction} className="mt-3 flex flex-col gap-3">
                <input type="hidden" name="id" value={t.id} />
                <TypeFields t={t} />
                <button
                  type="submit"
                  className="min-h-12 self-start rounded-xl bg-primary px-6 text-on-primary"
                >
                  Simpan
                </button>
              </form>
              <div className="mt-3 flex gap-3">
                <form action={toggleTypeAction}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="active" value={t.active ? '0' : '1'} />
                  <button type="submit" className="min-h-12 rounded-xl border border-primary px-6">
                    {t.active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </form>
                <form action={deleteTypeAction}>
                  <input type="hidden" name="id" value={t.id} />
                  <button
                    type="submit"
                    className="min-h-12 rounded-xl border border-red-700 px-6 text-red-800"
                  >
                    Hapus
                  </button>
                </form>
              </div>
            </details>
          </li>
        ))}
      </ul>
      <section aria-labelledby="baru" className="rounded-2xl bg-card p-4">
        <h2 id="baru" className="mb-3 text-lg font-semibold">
          Tambah jenis layanan
        </h2>
        <form action={createTypeAction} className="flex flex-col gap-3">
          <TypeFields />
          <button
            type="submit"
            className="min-h-12 self-start rounded-xl bg-primary px-6 text-on-primary"
          >
            Tambah
          </button>
        </form>
      </section>
    </main>
  )
}
