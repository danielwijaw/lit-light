import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listAllMembers } from '@/lib/data/members'
import { listPool, listRoles } from '@/lib/data/ministry'
import { SUGGESTED_ROLES } from '@/lib/ministry/schema'
import {
  addToPoolAction,
  createRoleAction,
  deleteRoleAction,
  removeFromPoolAction,
} from './actions'

// Memuat nama jemaat: dirender per permintaan, tanpa cache bersama.
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengatur penatalayanan.',
  isian: 'Isian belum tepat.',
  ada: 'Sudah ada (nama peran atau anggota tim yang sama).',
}
const OK: Record<string, string> = {
  peran: 'Peran ditambahkan.',
  peran_dihapus: 'Peran dihapus beserta tim dan jadwalnya.',
  tim: 'Tim diperbarui.',
}
const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

export default async function Penatalayanan({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'schedule.manage', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Penatalayanan</h1>
        <p>Peran Anda belum diizinkan mengatur penatalayanan.</p>
      </main>
    )
  }

  const q = await searchParams
  const [roles, pool, members] = await Promise.all([
    listRoles(branchId),
    listPool(branchId),
    listAllMembers(branchId),
  ])
  const name = new Map(members.map((m) => [m.id, m.fullName]))

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Penatalayanan</h1>
      <Link className="underline" href="/admin/penatalayanan/jadwal">
        Atur jadwal pelayan per tanggal
      </Link>
      <Link className="underline" href="/admin/penatalayanan/rekap">
        Rekap konfirmasi dan permintaan tukar
      </Link>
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

      {roles.length === 0 && <p>Belum ada peran. Contoh: {SUGGESTED_ROLES.join(', ')}.</p>}
      <ul className="flex flex-col gap-4">
        {roles.map((r) => {
          const team = pool[r.id] ?? []
          const candidates = members.filter((m) => !team.includes(m.id))
          return (
            <li key={r.id} className="flex flex-col gap-3 rounded-2xl bg-card p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xl font-semibold">{r.name}</h2>
                <p>{r.headcount} orang per ibadah</p>
              </div>
              {team.length === 0 ? (
                <p>Tim belum diisi.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {team.map((id) => (
                    <li key={id} className="flex flex-wrap items-center justify-between gap-2">
                      <span>{name.get(id) ?? 'Anggota (tidak aktif)'}</span>
                      <form action={removeFromPoolAction}>
                        <input type="hidden" name="roleId" value={r.id} />
                        <input type="hidden" name="memberId" value={id} />
                        <button type="submit" className="min-h-12 px-3 underline">
                          Keluarkan
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
              <form action={addToPoolAction} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="roleId" value={r.id} />
                <label className="flex min-w-48 flex-1 flex-col gap-1">
                  <span className="font-semibold">Tambah ke tim</span>
                  <select name="memberId" required className={input}>
                    <option value="">Pilih anggota…</option>
                    {candidates.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="min-h-12 rounded-xl bg-primary px-6 text-on-primary"
                >
                  Tambah
                </button>
              </form>
              <form action={deleteRoleAction}>
                <input type="hidden" name="roleId" value={r.id} />
                <button type="submit" className="min-h-12 rounded-xl px-4 text-red-800 underline">
                  Hapus peran ini
                </button>
              </form>
            </li>
          )
        })}
      </ul>

      <section
        aria-labelledby="baru"
        className="flex flex-col gap-4 rounded-2xl border border-primary/30 p-4"
      >
        <h2 id="baru" className="text-xl font-semibold">
          Peran baru
        </h2>
        <form action={createRoleAction} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Nama peran</span>
            <input name="name" required maxLength={60} list="saran" className={input} />
            <datalist id="saran">
              {SUGGESTED_ROLES.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Jumlah orang per ibadah</span>
            <input
              name="headcount"
              type="number"
              min={1}
              max={20}
              defaultValue={1}
              required
              className={input}
            />
          </label>
          <button
            type="submit"
            className="min-h-12 self-start rounded-xl bg-primary px-8 text-on-primary"
          >
            Simpan peran
          </button>
        </form>
      </section>
    </main>
  )
}
