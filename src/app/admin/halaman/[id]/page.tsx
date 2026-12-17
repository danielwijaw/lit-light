import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import { BLOCKS, BLOCK_TYPES } from '@/blocks/registry'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getPage } from '@/lib/data/pages'
import { savePageAction } from '../actions'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan melakukan itu.',
  isian: 'Judul wajib diisi.',
  lengkap:
    'Draf tersimpan, tetapi belum bisa diterbitkan: ada bagian yang belum lengkap (ditandai merah).',
}
const OK: Record<string, string> = {
  draf: 'Draf tersimpan. Belum terlihat oleh jemaat.',
  terbit: 'Sudah terbit.',
  dibatalkan: 'Penerbitan dibatalkan. Halaman kembali menjadi draf.',
}
const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'
const small = 'min-h-12 rounded-xl border border-primary px-4'

export default async function SuntingHalaman({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ok?: string; galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const id = z.uuid().safeParse((await params).id)
  const page = id.success ? await getPage(id.data) : null
  if (!page) notFound()

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  if (!can(user, 'page.edit', page.branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">{page.title}</h1>
        <p>Peran Anda belum diizinkan menyunting halaman ini.</p>
      </main>
    )
  }
  const canPublish = can(user, 'page.publish', page.branchId)
  const q = await searchParams

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <Link href="/admin/halaman" className="inline-flex min-h-12 items-center underline">
        Semua halaman
      </Link>
      <h1 className="text-2xl font-semibold text-primary">Sunting: {page.title}</h1>
      <p>
        /{page.slug} · {page.publishedAt ? 'Terbit' : 'Draf'}
        {page.publishedAt && (
          <>
            {' · '}
            <Link href={`/${page.slug}`} className="underline">
              Lihat halaman
            </Link>
          </>
        )}
      </p>
      {q.ok && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[q.ok] ?? 'Tersimpan.'}
        </p>
      )}
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}

      <form action={savePageAction} className="flex flex-col gap-6">
        <input type="hidden" name="id" value={page.id} />
        <input type="hidden" name="count" value={page.draft.length} />
        {/* Tombol bawaan saat Enter ditekan: simpan draf (bukan hapus/pindah). */}
        <button type="submit" name="intent" value="save" tabIndex={-1} className="sr-only">
          Simpan draf
        </button>

        <label className="flex flex-col gap-1">
          <span className="font-semibold">Judul halaman</span>
          <input
            name="title"
            required
            maxLength={100}
            defaultValue={page.title}
            className={input}
          />
        </label>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex min-h-12 items-center gap-3">
            <input
              type="checkbox"
              name="showInMenu"
              defaultChecked={page.showInMenu}
              className="size-6"
            />
            Tampilkan di menu (setelah terbit)
          </label>
          <label className="flex items-center gap-2">
            Urutan di menu
            <input
              name="menuOrder"
              type="number"
              min={0}
              max={99}
              defaultValue={page.menuOrder}
              className="min-h-12 w-24 rounded-xl border border-primary/40 bg-card px-3"
            />
          </label>
        </div>

        {page.draft.map((b, i) => {
          const def = BLOCKS[b.type]
          const complete = def.schema.safeParse(b.props).success
          const props = { ...(def.defaults as object), ...(b.props as object) }
          return (
            <fieldset
              key={b.id}
              className={`flex flex-col gap-3 rounded-2xl border p-4 ${complete ? 'border-primary/30' : 'border-red-600'}`}
            >
              <legend className="px-2 text-lg font-semibold">
                {i + 1}. {def.label}
              </legend>
              {!complete && (
                <p role="note" className="font-semibold text-red-800">
                  Bagian ini belum lengkap.
                </p>
              )}
              <input type="hidden" name={`b${i}_type`} value={b.type} />
              <input type="hidden" name={`b${i}_id`} value={b.id} />
              <def.Editor prefix={`b${i}_`} props={props} />
              <label className="flex min-h-12 items-center gap-3">
                <input
                  type="checkbox"
                  name={`b${i}_hidden`}
                  defaultChecked={b.hidden}
                  className="size-6"
                />
                Sembunyikan dari halaman
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  name="op"
                  value={`up:${i}`}
                  disabled={i === 0}
                  className={small}
                >
                  Naik
                </button>
                <button
                  type="submit"
                  name="op"
                  value={`down:${i}`}
                  disabled={i === page.draft.length - 1}
                  className={small}
                >
                  Turun
                </button>
                <button type="submit" name="op" value={`delete:${i}`} className={small}>
                  Hapus bagian
                </button>
              </div>
            </fieldset>
          )
        })}

        <section aria-labelledby="tambah" className="flex flex-col gap-2">
          <h2 id="tambah" className="text-xl font-semibold">
            Tambah bagian
          </h2>
          <div className="flex flex-wrap gap-2">
            {BLOCK_TYPES.map((t) => (
              <button key={t} type="submit" name="op" value={`add:${t}`} className={small}>
                {BLOCKS[t].label}
              </button>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            name="intent"
            value="save"
            className="min-h-12 rounded-xl border border-primary px-6"
          >
            Simpan draf
          </button>
          {canPublish && (
            <button
              type="submit"
              name="intent"
              value="publish"
              className="min-h-12 rounded-xl bg-primary px-6 text-on-primary"
            >
              {page.publishedAt ? 'Terbitkan perubahan' : 'Terbitkan'}
            </button>
          )}
          {canPublish && page.publishedAt && (
            <button
              type="submit"
              name="intent"
              value="unpublish"
              className="min-h-12 rounded-xl border border-primary px-6"
            >
              Batalkan terbit
            </button>
          )}
          {canPublish && (
            <button
              type="submit"
              name="intent"
              value="delete"
              className="min-h-12 rounded-xl border border-red-700 px-6 text-red-800"
            >
              Hapus halaman
            </button>
          )}
        </div>
      </form>
    </main>
  )
}
