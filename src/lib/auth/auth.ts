import { betterAuth, type BetterAuthOptions } from 'better-auth'
import { memoryAdapter } from 'better-auth/adapters/memory'
import { nextCookies } from 'better-auth/next-js'
import { twoFactor } from 'better-auth/plugins'
import { getEnv, type Env } from '@/lib/env'
import { getPool } from '@/lib/db/client'
import { DEMO_ADMIN } from '@/lib/mock/fixtures'

/**
 * Better Auth self-managed (D-15): berjalan di dalam Next.js, tabelnya di Postgres biasa.
 * Pendaftaran publik ditutup: akun pengurus dibuat lewat undangan/wizard awal di sisi server.
 * Magic link menyusul setelah penyedia email dipilih (progress §3).
 */
/** Basis data di memori berisi satu akun demo (mode mock). Hilang saat server restart. */
function demoMemoryDb() {
  const now = new Date()
  return {
    user: [
      {
        id: DEMO_ADMIN.id,
        name: DEMO_ADMIN.name,
        email: DEMO_ADMIN.email,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
        twoFactorEnabled: false,
      },
    ],
    account: [
      {
        id: `${DEMO_ADMIN.id}-credential`,
        accountId: DEMO_ADMIN.id,
        providerId: 'credential',
        userId: DEMO_ADMIN.id,
        password: DEMO_ADMIN.passwordHash,
        createdAt: now,
        updatedAt: now,
      },
    ],
    session: [],
    verification: [],
    twoFactor: [],
    rateLimit: [],
  }
}

export function authOptions(env: Env): BetterAuthOptions {
  const mock = env.USE_MOCK_DATA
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
    database: mock ? memoryAdapter(demoMemoryDb()) : getPool(),
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12 },
    socialProviders: google,
    session: {
      expiresIn: 60 * 60 * 24 * 3, // sesi pengurus pendek: 3 hari
      updateAge: 60 * 60 * 12,
      freshAge: 60 * 5, // aksi kritis meminta login ulang dalam 5 menit terakhir
      // Mode mock: memori tidak dibagi antar instance serverless, jadi sesi divalidasi dari cookie bertanda tangan.
      ...(mock ? { cookieCache: { enabled: true, maxAge: 60 * 60 * 8 } } : {}),
    },
    rateLimit: { enabled: true, storage: mock ? 'memory' : 'database', window: 60, max: 30 },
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
