import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listFormats } from '@/lib/data/letters'
import {
  LETTER_KIND_LABELS,
  LETTER_KINDS,
  PAPERS,
  PLACEHOLDER_LABELS,
  PLACEHOLDERS,
} from '@/lib/letters/schema'
import { copyFormatAction, deleteFormatAction, saveFormatAction } from './actions'

export const instant = false
export const metadata = { title: 'Format surat — Lit Light' }

const GALAT: Record<string, string> = {
  izin: 'Hanya Admin Gereja yang boleh mengubah format surat.',
  isian:
    'Isian belum tepat. Judul dan isi wajib; penanda hanya boleh yang ada di daftar; jangan menulis nomor KTP/KK.',
  nama: 'Nama format itu sudah dipakai. Pilih nama lain.',
  tidak_ada: 'Format itu tidak ditemukan.',
}
const OK: Record<string, string> = {
  salin: 'Format disalin. Sesuaikan isinya di bawah.',
  simpan: 'Format tersimpan.',
  hapus: 'Format dihapus.',
}
const field = 'min-h-12 rounded-xl border border-primary/40 bg-card px-3'

export default async function FormatSurat({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string; ubah?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  const branchId = await managedBranchId(grants)
  if (!branchId || !can({ grants }, 'member.read', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <p>Peran Anda belum diizinkan melihat format surat.</p>
      </main>
    )
  }
  const mayEdit = can({ grants }, 'member.write', null)
  const { galat, ok, ubah } = await searchParams
  const formats = await listFormats()
  const editing = mayEdit ? (formats.find((f) => f.id === ubah && !f.builtin) ?? null) : null
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Format surat</h1>
      <p>
        Format bawaan tidak bisa diubah, tapi bisa disalin lalu disesuaikan. Di isi surat, tulis
        penanda seperti <code>{'{{nama}}'}</code>; penanda diisi dari data jemaat saat dicetak.
      </p>
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      {ok && OK[ok] && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[ok]}
        </p>
      )}
      {LETTER_KINDS.map((kind) => (
        <section key={kind} aria-label={LETTER_KIND_LABELS[kind]} className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{LETTER_KIND_LABELS[kind]}</h2>
          <ul className="flex flex-col gap-2">
            {formats
              .filter((f) => f.kind === kind)
              .map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
                  <span className="flex-1">
                    {f.name} · {f.paper}
                    {f.builtin && ' · bawaan'}
                  </span>
                  {mayEdit && (
                    <form action={copyFormatAction}>
                      <input type="hidden" name="id" value={f.id} />
                      <button
                        type="submit"
                        className="min-h-12 rounded-xl border border-primary px-4"
                      >
                        Salin
                      </button>
                    </form>
                  )}
                  {mayEdit && !f.builtin && (
                    <>
                      <Link
                        className="min-h-12 underline"
                        href={`/admin/surat/format?ubah=${f.id}`}
                      >
                        Ubah
                      </Link>
                      <form action={deleteFormatAction}>
                        <input type="hidden" name="id" value={f.id} />
                        <button
                          type="submit"
                          className="min-h-12 rounded-xl border border-red-700 px-4 text-red-900"
                        >
                          Hapus
                        </button>
                      </form>
                    </>
                  )}
                </li>
              ))}
          </ul>
        </section>
      ))}
      {editing && (
        <form action={saveFormatAction} className="flex flex-col gap-4 rounded-2xl border p-4">
          <h2 className="text-xl font-semibold">Ubah: {editing.name}</h2>
          <input type="hidden" name="id" value={editing.id} />
          <label className="flex flex-col gap-1">
            Jenis surat
            <select className={field} name="kind" defaultValue={editing.kind}>
              {LETTER_KINDS.map((k) => (
                <option key={k} value={k}>
                  {LETTER_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            Nama format
            <input
              className={field}
              name="name"
              maxLength={60}
              defaultValue={editing.name}
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            Judul surat
            <input
              className={field}
              name="title"
              maxLength={80}
              defaultValue={editing.title}
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            Isi surat (baris kosong = paragraf baru)
            <textarea
              className="min-h-48 rounded-xl border border-primary/40 bg-card p-3"
              name="body"
              maxLength={2000}
              defaultValue={editing.body}
              required
            />
          </label>
          <p className="text-sm">
            Penanda yang tersedia:{' '}
            {PLACEHOLDERS.map((p) => `{{${p}}} (${PLACEHOLDER_LABELS[p]})`).join(', ')}.
          </p>
          <label className="flex flex-col gap-1">
            Kertas
            <select className={field} name="paper" defaultValue={editing.paper}>
              {PAPERS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="showLogo"
              defaultChecked={editing.showLogo}
              className="size-6"
            />
            Tampilkan logo gereja
          </label>
          <label className="flex flex-col gap-1">
            Jabatan penandatangan (boleh dikosongkan)
            <input
              className={field}
              name="signerTitle"
              maxLength={60}
              defaultValue={editing.signerTitle}
            />
          </label>
          <button type="submit" className="min-h-12 rounded-xl bg-primary px-6 text-on-primary">
            Simpan format
          </button>
        </form>
      )}
    </main>
  )
}
