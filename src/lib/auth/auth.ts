import { betterAuth, type BetterAuthOptions } from 'better-auth'
import { nextCookies } from 'better-auth/next-js'
import { twoFactor } from 'better-auth/plugins'
import { getEnv, type Env } from '@/lib/env'
import { getPool } from '@/lib/db/client'

/**
 * Better Auth self-managed (D-15): berjalan di dalam Next.js, tabelnya di Postgres biasa.
 * Pendaftaran publik ditutup: akun pengurus dibuat lewat undangan/wizard awal di sisi server.
 * Magic link menyusul setelah penyedia email dipilih (progress §3).
 */
export function authOptions(env: Env): BetterAuthOptions {
  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
        }
      : undefined

  return {
    appName: 'Lit Light',
    baseURL: env.NEXT_PUBLIC_APP_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.NEXT_PUBLIC_APP_URL],
    database: getPool(),
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12 },
    socialProviders: google,
    session: {
      expiresIn: 60 * 60 * 24 * 3, // sesi pengurus pendek: 3 hari
      updateAge: 60 * 60 * 12,
      freshAge: 60 * 5, // aksi kritis meminta login ulang dalam 5 menit terakhir
    },
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 30 },
    plugins: [twoFactor({ issuer: 'Lit Light' }), nextCookies()],
  }
}

let instance: ReturnType<typeof createAuth> | undefined

function createAuth() {
  return betterAuth(authOptions(getEnv()))
}

/** Dibuat saat pertama dipakai agar `next build` tidak butuh env rahasia. */
export function getAuth() {
  instance ??= createAuth()
  return instance
}
