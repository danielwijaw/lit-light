import { getChurchProfile } from '@/lib/data/church'
import { getEnv } from '@/lib/env'
import { DEMO_ADMIN, DEMO_EXTRA_STAFF, DEMO_SECRETARY } from '@/lib/mock/fixtures'
import { signInAction } from './actions'
import { AuthShell, authButton, authInput } from './AuthShell'

// Dirender per permintaan (nonce CSP + searchParams).
export const instant = false

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const { galat } = await searchParams
  const { USE_MOCK_DATA: mock, DEMO_MODE: demo } = getEnv()
  const church = await getChurchProfile()

  return (
    <AuthShell title="Masuk pengurus" subtitle={church?.name}>
      {mock ? (
        <p
          role="note"
          className="rounded-2xl bg-accent/20 px-4 py-3.5 text-[0.8333rem] leading-snug"
        >
          <strong>Mode demo</strong> — data fiktif. Masuk dengan nama pengguna{' '}
          <code>{DEMO_ADMIN.username}</code> dan kata sandi <code>{DEMO_ADMIN.password}</code>.
        </p>
      ) : (
        demo && (
          <div
            role="note"
            className="rounded-2xl bg-accent/20 px-4 py-3.5 text-[0.8333rem] leading-snug"
          >
            <p>
              <strong>Mode demo</strong> — data fiktif, dikembalikan otomatis tiap 3 hari. Semua
              akun memakai kata sandi <code>{DEMO_ADMIN.password}</code>.
            </p>
            <ul className="mt-2 list-disc pl-5">
              {[
                [DEMO_ADMIN.username, 'Admin Gereja, semua cabang'],
                [DEMO_SECRETARY.username, 'Sekretaris, Cabang Pusat'],
                ...DEMO_EXTRA_STAFF.map((u) => [
                  u.username,
                  u.role === 'treasurer' ? 'Bendahara, Cabang Pusat' : 'Gembala, Cabang Pusat',
                ]),
              ].map(([user, role]) => (
                <li key={user}>
                  <code>{user}</code> — {role}
                </li>
              ))}
            </ul>
          </div>
        )
      )}
      <form action={signInAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 font-semibold">
          Nama pengguna atau email
          <input
            name="identifier"
            type="text"
            autoCapitalize="none"
            autoComplete="username"
            required
            maxLength={254}
            className={authInput}
          />
        </label>
        <label className="flex flex-col gap-1.5 font-semibold">
          Kata sandi
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={200}
            className={authInput}
          />
        </label>
        <button type="submit" className={authButton}>
          Masuk
        </button>
      </form>
      {galat && (
        <p
          role="alert"
          className="rounded-2xl bg-red-100 px-4 py-3.5 text-[0.8333rem] text-red-900"
        >
          {galat === 'kunci'
            ? 'Terlalu banyak percobaan. Tunggu 15 menit, atau minta Admin Gereja mereset kata sandi.'
            : 'Nama pengguna atau kata sandi belum tepat. Silakan coba lagi.'}
        </p>
      )}
    </AuthShell>
  )
}
