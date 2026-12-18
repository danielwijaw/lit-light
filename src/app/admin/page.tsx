import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isAllBranches, managedBranchId } from '@/lib/auth/branch'
import { needsMfaReminder } from '@/lib/auth/mfa'
import { can, ROLE_LABELS } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { countPending } from '@/lib/data/giving'
import { countNewRequests } from '@/lib/data/services'
import { listAudit } from '@/lib/data/audit'
import { listBranches } from '@/lib/data/branches'
import { getChurchProfile } from '@/lib/data/church'
import { getGrants } from '@/lib/data/grants'
import { getEnv } from '@/lib/env'
import { BranchBar } from './BranchBar'
import { signOutAction } from './masuk/actions'

// Area pengurus sengaja memblokir & dirender per permintaan: nonce CSP tidak kompatibel dengan shell statis.
export const instant = false

const WAKTU = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

export default async function AdminHome() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const church = await getChurchProfile()
  const branchId = await managedBranchId(user.grants)
  const canReadAudit = can(user, 'audit.read', null)
  const newRequests =
    branchId && can(user, 'service_request.manage', branchId) ? await countNewRequests(branchId) : 0
  const pendingGiving =
    branchId && can(user, 'giving.approve', branchId) ? await countPending(branchId) : 0
  const audit = canReadAudit ? await listAudit(10) : []
  const mock = getEnv().USE_MOCK_DATA
  const mfaOn = Boolean((session.user as { twoFactorEnabled?: boolean }).twoFactorEnabled)

  const branches = isAllBranches(user.grants) ? await listBranches() : []
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      {mock && (
        <p role="note" className="rounded-xl bg-accent/20 p-4">
          <strong>Mode demo</strong> — semua data di sini fiktif dan disimpan di memori.
        </p>
      )}
      <h1 className="text-2xl font-semibold text-primary">Shalom, {session.user.name}</h1>
      {branchId && (
        <BranchBar grants={user.grants} branches={branches} current={branchId} back="/admin" />
      )}

      {needsMfaReminder(user.grants, mfaOn) && (
        <p role="note" className="rounded-xl bg-accent/20 p-4">
          Akun Anda memegang data penting. Aktifkan{' '}
          <Link className="underline" href="/admin/keamanan">
            verifikasi dua langkah (MFA)
          </Link>{' '}
          agar lebih aman.
        </p>
      )}

      <section aria-labelledby="peran" className="flex flex-col gap-1">
        <h2 id="peran" className="text-xl font-semibold">
          Peran Anda
        </h2>
        {user.grants.length === 0 ? (
          <p>Belum ada peran. Hubungi Admin Gereja.</p>
        ) : (
          <ul>
            {user.grants.map((g) => (
              <li key={`${g.role}-${g.branchId}`}>
                {ROLE_LABELS[g.role]} — {g.branchId === null ? 'semua cabang' : 'satu cabang'}
              </li>
            ))}
          </ul>
        )}
        <p>
          <Link className="underline" href="/admin/keamanan">
            Keamanan akun
          </Link>{' '}
          — MFA {mfaOn ? 'aktif ✓' : 'belum aktif'}
        </p>
        {branchId && can(user, 'komsel.manage', branchId) && (
          <p>
            <Link className="underline" href="/admin/komsel">
              Komsel
            </Link>
          </p>
        )}
        {can(user, 'user.manage', null) && (
          <p>
            <Link className="underline" href="/admin/profil">
              Profil gereja
            </Link>
          </p>
        )}
        {can(user, 'user.manage', null) && (
          <p>
            <Link className="underline" href="/admin/retensi">
              Masa simpan data
            </Link>
          </p>
        )}
      </section>

      {church ? (
        <section aria-labelledby="gereja" className="flex flex-col gap-2">
          <h2 id="gereja" className="text-xl font-semibold">
            {church.name}
          </h2>
          <p>{church.tagline}</p>
          <ul className="mt-2 flex flex-col gap-1">
            {church.serviceTimes.map((t) => (
              <li key={`${t.dayOfWeek}-${t.startTime}`}>
                {DAYS[t.dayOfWeek]}, {t.startTime.replace(':', '.')} — {t.label}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p>Belum ada data gereja. Jalankan wizard awal atau isi data demo.</p>
      )}

      <section aria-labelledby="aktivitas" className="flex flex-col gap-1">
        <h2 id="aktivitas" className="text-xl font-semibold">
          Aktivitas terbaru
        </h2>
        {!canReadAudit ? (
          <p>Riwayat aktivitas hanya dapat dilihat oleh Admin Gereja.</p>
        ) : audit.length === 0 ? (
          <p>Belum ada aktivitas tercatat.</p>
        ) : (
          <ul className="text-sm">
            {audit.map((a, i) => (
              <li key={`${a.at}-${i}`}>
                {WAKTU.format(new Date(a.at))} WIB — {a.action}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p>
        <Link className="underline" href="/admin/minggu">
          Siapkan Minggu
        </Link>
        {' · '}
        <Link className="underline" href="/admin/tamu">
          Tamu
        </Link>
        {' · '}
        <Link className="underline" href="/admin/kalender">
          Kalender
        </Link>
        {' · '}
        <Link className="underline" href="/admin/halaman">
          Halaman
        </Link>
        {' · '}
        <Link className="underline" href="/admin/jemaat">
          Jemaat
        </Link>
        {' · '}
        <Link className="underline" href="/admin/penatalayanan">
          Penatalayanan
        </Link>
        {' · '}
        <Link className="underline" href="/admin/renungan">
          Renungan
        </Link>
        {' · '}
        <Link className="underline" href="/admin/pengumuman">
          Pengumuman
        </Link>
        {' · '}
        <Link className="underline" href="/admin/khotbah">
          Khotbah
        </Link>
        {' · '}
        <Link className="underline" href="/admin/doa">
          Doa
        </Link>
        {' · '}
        <Link className="underline" href="/admin/keuangan">
          Keuangan{pendingGiving > 0 ? ` (${pendingGiving} usulan rekening)` : ''}
        </Link>
        {' · '}
        <Link className="underline" href="/admin/pengajuan">
          Pengajuan layanan{newRequests > 0 ? ` (${newRequests} baru)` : ''}
        </Link>
      </p>

      <form action={signOutAction}>
        <button type="submit" className="min-h-12 rounded-xl border border-primary px-6">
          Keluar
        </button>
      </form>
    </main>
  )
}
