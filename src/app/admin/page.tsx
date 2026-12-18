import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isAllBranches, managedBranchId } from '@/lib/auth/branch'
import { needsMfaReminder } from '@/lib/auth/mfa'
import { can, ROLE_LABELS } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listAudit } from '@/lib/data/audit'
import { listBranches } from '@/lib/data/branches'
import { getChurchProfile } from '@/lib/data/church'
import { getGrants } from '@/lib/data/grants'
import { getEnv } from '@/lib/env'
import { BranchBar } from './BranchBar'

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

const HARI_INI = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

export default async function AdminHome() {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const church = await getChurchProfile()
  const branchId = await managedBranchId(user.grants)
  const canReadAudit = can(user, 'audit.read', null)
  const audit = canReadAudit ? await listAudit(10) : []
  const mock = getEnv().USE_MOCK_DATA
  const mfaOn = Boolean((session.user as { twoFactorEnabled?: boolean }).twoFactorEnabled)

  const allBranches = isAllBranches(user.grants)
  const branches = allBranches ? await listBranches() : []
  const card = 'flex flex-col gap-2.5 rounded-[1.1111rem] border border-line bg-white px-6 py-5'
  return (
    <main className="stagger flex max-w-5xl flex-col gap-6 px-6 py-9 md:px-10">
      {mock && (
        <p role="note" className="rounded-2xl bg-accent/20 px-[1.1111rem] py-3.5">
          <strong>Mode demo</strong> — semua data di sini fiktif dan disimpan di memori.
        </p>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[2.125rem] font-extrabold leading-tight tracking-tight">
            Shalom, {session.user.name}
          </h1>
          <p className="mt-1 text-muted">
            {HARI_INI.format(new Date())}
            {church ? ` · ${church.name}` : ''}
          </p>
        </div>
        {needsMfaReminder(user.grants, mfaOn) && (
          <Link
            href="/admin/keamanan"
            className="rounded-full bg-red-100 px-3.5 py-2 text-sm font-semibold text-red-900"
          >
            Belum memakai verifikasi 2 langkah
          </Link>
        )}
      </div>
      {branchId && (
        <BranchBar grants={user.grants} branches={branches} current={branchId} back="/admin" />
      )}

      {church && church.setupStep < 5 && can(user, 'user.manage', null) && (
        <section
          aria-labelledby="persiapan"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[1.1111rem] bg-board px-6 py-5 text-on-board"
        >
          <div>
            <h2 id="persiapan" className="text-xl font-bold">
              Lanjutkan persiapan situs
            </h2>
            <p className="text-board-soft">
              {church.setupStep} dari 5 langkah selesai. Beranda sudah jadi setelah semuanya terisi.
            </p>
          </div>
          <Link
            href="/admin/persiapan"
            className="inline-flex min-h-12 items-center rounded-[0.875rem] bg-accent px-6 font-bold text-on-accent"
          >
            Lanjutkan
          </Link>
        </section>
      )}

      <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(17.5rem,1fr))]">
        <section aria-labelledby="peran" className={card}>
          <h2 id="peran" className="text-xl font-bold">
            Peran Anda
          </h2>
          {user.grants.length === 0 ? (
            <p>Belum ada peran. Hubungi Admin Gereja.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {user.grants.map((g) => (
                <li key={`${g.role}-${g.branchId}`} className="rounded-full bg-card px-3 py-1.5">
                  <span className="font-semibold">{ROLE_LABELS[g.role]}</span>
                  {' — '}
                  {g.branchId === null ? 'semua cabang' : 'satu cabang'}
                </li>
              ))}
            </ul>
          )}
          {branches.length > 0 && (
            <p className="text-sm text-muted">Cabang: {branches.map((b) => b.name).join(', ')}</p>
          )}
          <p className="text-sm">
            <Link className="underline" href="/admin/keamanan">
              Keamanan akun
            </Link>{' '}
            — MFA {mfaOn ? 'aktif ✓' : 'belum aktif'}
          </p>
        </section>

        <section aria-labelledby="jadwal" className={card}>
          <h2 id="jadwal" className="text-xl font-bold">
            Jadwal ibadah
          </h2>
          {church ? (
            <ul className="flex flex-col gap-1.5">
              {church.serviceTimes.map((t) => (
                <li key={`${t.dayOfWeek}-${t.startTime}`} className="flex justify-between gap-2.5">
                  <span>{t.label}</span>
                  <b>
                    {DAYS[t.dayOfWeek]}, {t.startTime.replace(':', '.')}
                  </b>
                </li>
              ))}
            </ul>
          ) : (
            <p>Belum ada data gereja. Jalankan wizard awal atau isi data demo.</p>
          )}
        </section>

        <section aria-labelledby="aktivitas" className={card}>
          <h2 id="aktivitas" className="text-xl font-bold">
            Aktivitas terbaru
          </h2>
          {!canReadAudit ? (
            <p>Riwayat aktivitas hanya dapat dilihat oleh Admin Gereja.</p>
          ) : audit.length === 0 ? (
            <p>Belum ada aktivitas tercatat.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-[0.9375rem]">
              {audit.map((a, i) => (
                <li key={`${a.at}-${i}`}>
                  {WAKTU.format(new Date(a.at))} WIB — {a.action}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}
