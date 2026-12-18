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
  'foto-format':
    'Foto ditolak: pakai JPEG, PNG, atau WebP yang utuh (SVG tidak diterima). Bagian lain sudah tersimpan.',
  'foto-ukuran': 'Foto ditolak: ukuran berkas maksimal 5 MB. Bagian lain sudah tersimpan.',
  'foto-penyimpanan':
    'Penyimpanan berkas belum disiapkan, jadi foto belum bisa diunggah. Bagian lain sudah tersimpan.',
  lengkap:
    'Draf tersimpan, tetapi belum bisa diterbitkan: ada bagian yang belum lengkap (ditandai merah).',
}
const OK: Record<string, string> = {
  draf: 'Draf tersimpan. Belum terlihat oleh jemaat.',
  terbit: 'Sudah terbit.',
  dibatalkan: 'Penerbitan dibatalkan. Halaman kembali menjadi draf.',
}
const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

export default async function SuntingHalaman({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ok?: string; galat?: string; bagian?: string }>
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

  const total = page.draft.length
  const sel = Math.min(
    Math.max(Number.parseInt(q.bagian ?? '0', 10) || 0, 0),
    Math.max(total - 1, 0),
  )
  const ghost =
    'inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 font-semibold'
  const iconBtn =
    'inline-flex size-9 items-center justify-center rounded-[10px] bg-card disabled:opacity-40'

  return (
    <form action={savePageAction} className="group/v flex min-h-screen flex-col">
      <input type="hidden" name="id" value={page.id} />
      <input type="hidden" name="count" value={total} />
      <input type="hidden" name="bagian" value={sel} />
      <input type="radio" name="tampilan" id="v-phone" defaultChecked className="sr-only" />
      <input type="radio" name="tampilan" id="v-laptop" className="sr-only" />
      {/* Tombol bawaan saat Enter ditekan: simpan draf (bukan hapus/pindah). */}
      <button type="submit" name="intent" value="save" tabIndex={-1} className="sr-only">
        Simpan draf
      </button>

      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-6 py-3.5">
        <div className="flex items-center gap-3.5">
          <Link
            href="/admin/halaman"
            aria-label="Kembali"
            className="flex size-11 items-center justify-center rounded-xl bg-card"
          >
            ‹
          </Link>
          <div className="flex flex-col">
            <b className="text-lg">{page.title}</b>
            <span className="text-[0.8125rem] font-semibold text-green-700">
              {page.publishedAt ? 'Terbit' : 'Draf'} · /{page.slug}
              {page.publishedAt && (
                <>
                  {' · '}
                  <Link href={`/${page.slug}`} className="underline">
                    Lihat halaman
                  </Link>
                </>
              )}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-xl bg-card p-1">
            <label
              htmlFor="v-phone"
              className="flex min-h-10 cursor-pointer items-center rounded-[10px] px-3.5 text-muted group-has-[#v-phone:checked]/v:bg-white group-has-[#v-phone:checked]/v:font-bold group-has-[#v-phone:checked]/v:text-ink"
            >
              Tampilan HP
            </label>
            <label
              htmlFor="v-laptop"
              className="flex min-h-10 cursor-pointer items-center rounded-[10px] px-3.5 text-muted group-has-[#v-laptop:checked]/v:bg-white group-has-[#v-laptop:checked]/v:font-bold group-has-[#v-laptop:checked]/v:text-ink"
            >
              Laptop
            </label>
          </div>
          <Link href={`/admin/halaman/${page.id}?bagian=${sel}`} className={ghost}>
            Batalkan
          </Link>
          <button type="submit" name="intent" value="save" className={ghost}>
            Simpan draf
          </button>
          {canPublish && (
            <button
              type="submit"
              name="intent"
              value="publish"
              className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-bold text-on-primary"
            >
              {page.publishedAt ? 'Terbitkan perubahan' : 'Terbitkan'}
            </button>
          )}
        </div>
      </header>

      {(q.ok || q.galat) && (
        <div className="px-6 pt-4">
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
        </div>
      )}

      <div className="flex flex-1 flex-wrap gap-6 p-6">
        <section
          aria-label="Bagian halaman"
          className="flex max-w-[300px] flex-[1_1_260px] flex-col gap-2.5"
        >
          <h2 className="text-lg font-bold">Bagian halaman</h2>
          {total === 0 && <p className="text-muted">Belum ada bagian. Tambahkan yang pertama.</p>}
          {page.draft.map((b, i) => {
            const def = BLOCKS[b.type]
            const complete = def.schema.safeParse(b.props).success
            return (
              <div
                key={b.id}
                className={`flex items-center gap-1.5 rounded-[14px] bg-white py-1.5 pl-3.5 pr-2 ${i === sel ? 'border-2 border-accent' : 'border border-line'} ${complete ? '' : 'ring-2 ring-red-600'}`}
              >
                <button
                  type="submit"
                  name="op"
                  value={`pick:${i}`}
                  aria-current={i === sel ? 'true' : undefined}
                  className="min-h-11 flex-1 text-left font-semibold"
                >
                  {def.label}
                  {b.hidden && (
                    <span className="ml-2 text-sm font-normal text-muted">tersembunyi</span>
                  )}
                  {!complete && <span className="ml-2 text-sm text-red-800">belum lengkap</span>}
                </button>
                <button
                  type="submit"
                  name="op"
                  value={`up:${i}`}
                  disabled={i === 0}
                  aria-label="Pindah ke atas"
                  className={iconBtn}
                >
                  ▲
                </button>
                <button
                  type="submit"
                  name="op"
                  value={`down:${i}`}
                  disabled={i === total - 1}
                  aria-label="Pindah ke bawah"
                  className={iconBtn}
                >
                  ▼
                </button>
              </div>
            )
          })}
          <details className="rounded-2xl border-2 border-dashed border-line">
            <summary className="flex min-h-14 cursor-pointer items-center justify-center font-bold text-primary">
              + Tambah bagian
            </summary>
            <div className="flex flex-wrap gap-2 p-3">
              {BLOCK_TYPES.map((t) => (
                <button key={t} type="submit" name="op" value={`add:${t}`} className={ghost}>
                  {BLOCKS[t].label}
                </button>
              ))}
            </div>
          </details>
          <details className="rounded-2xl bg-white p-4">
            <summary className="min-h-8 cursor-pointer font-semibold">Pengaturan halaman</summary>
            <div className="mt-3 flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-semibold">Judul halaman</span>
                <input name="title" maxLength={100} defaultValue={page.title} className={input} />
              </label>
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
              {canPublish && page.publishedAt && (
                <button type="submit" name="intent" value="unpublish" className={ghost}>
                  Batalkan terbit
                </button>
              )}
              {canPublish && (
                <button
                  type="submit"
                  name="intent"
                  value="delete"
                  className="inline-flex min-h-11 items-center rounded-xl border border-red-700 px-4 font-semibold text-red-800"
                >
                  Hapus halaman
                </button>
              )}
            </div>
          </details>
        </section>

        <section aria-label="Pratinjau" className="flex min-w-0 flex-[1_1_340px] justify-center">
          <div className="w-[340px] self-start overflow-hidden rounded-[2.25rem] border-[10px] border-ink bg-surface group-has-[#v-laptop:checked]/v:w-full group-has-[#v-laptop:checked]/v:max-w-3xl group-has-[#v-laptop:checked]/v:rounded-2xl">
            <p className="border-b border-line px-4 py-3 text-sm font-bold">{page.title}</p>
            {/* inert: tautan dan tombol di pratinjau tidak bisa diklik atau difokuskan */}
            <div inert className="flex flex-col gap-3 p-3">
              {total === 0 && <p className="p-3 text-muted">Halaman masih kosong.</p>}
              {page.draft.map((b, i) => {
                const def = BLOCKS[b.type]
                const parsed = def.schema.safeParse(b.props)
                if (b.hidden) return null
                return (
                  <div
                    key={b.id}
                    className={`rounded-2xl ${i === sel ? 'outline outline-[3px] outline-offset-2 outline-accent' : ''}`}
                  >
                    {parsed.success ? (
                      <def.Render props={parsed.data} />
                    ) : (
                      <p className="rounded-xl bg-card p-3 text-sm text-muted">
                        {def.label}: belum lengkap
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <section
          aria-label="Ubah bagian"
          className="flex max-w-[360px] flex-[1_1_300px] flex-col gap-4 self-start rounded-[1.25rem] border border-line bg-white p-5"
        >
          {page.draft.map((b, i) => {
            const def = BLOCKS[b.type]
            const props = { ...(def.defaults as object), ...(b.props as object) }
            const shown = i === sel
            return (
              <div key={b.id} hidden={!shown} className="flex flex-col gap-4">
                {shown && <h2 className="text-lg font-bold">Ubah: {def.label}</h2>}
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
                {shown && (
                  <button
                    type="submit"
                    name="op"
                    value={`delete:${i}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-300 px-4 font-semibold text-red-800"
                  >
                    Hapus bagian
                  </button>
                )}
              </div>
            )
          })}
          {total === 0 && <p className="text-muted">Pilih &ldquo;Tambah bagian&rdquo; di kiri.</p>}
        </section>
      </div>
    </form>
  )
}
