import { betterAuth, type BetterAuthOptions } from 'better-auth'
import { memoryAdapter } from 'better-auth/adapters/memory'
import { nextCookies } from 'better-auth/next-js'
import { twoFactor, username } from 'better-auth/plugins'
import { getEnv, type Env } from '@/lib/env'
import { getPool } from '@/lib/db/client'
import { DEMO_ADMIN, DEMO_SECRETARY } from '@/lib/mock/fixtures'
import { MIN_PASSWORD_LENGTH } from './passwords'

/**
 * Better Auth self-managed (D-15): berjalan di dalam Next.js, tabelnya di Postgres biasa.
 * Pendaftaran publik ditutup: akun pengurus dibuat lewat undangan/wizard awal di sisi server.
 * Magic link menyusul setelah penyedia email dipilih (progress §3).
 */
/** Basis data di memori berisi akun demo (mode mock). Hilang saat server restart. */
function demoMemoryDb() {
  const now = new Date()
  const users = [DEMO_ADMIN, DEMO_SECRETARY]
  return {
    user: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
      twoFactorEnabled: false,
      username: u.username,
      mustChangePassword: false,
      disabledAt: null,
    })),
    account: users.map((u) => ({
      id: `${u.id}-credential`,
      accountId: u.id,
      providerId: 'credential',
      userId: u.id,
      password: u.passwordHash,
      createdAt: now,
      updatedAt: now,
    })),
    session: [],
    verification: [],
    twoFactor: [],
    rateLimit: [],
  }
}

export function authOptions(env: Env) {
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
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH, // 8 (D-70); sandi umum ditolak di passwords.ts
    },
    user: {
      // Dikelola server saja (input: false): pengguna tidak bisa mengubahnya lewat API Better Auth.
      additionalFields: {
        mustChangePassword: { type: 'boolean', required: false, defaultValue: false, input: false },
        disabledAt: { type: 'date', required: false, input: false },
      },
    },
    socialProviders: google,
    session: {
      expiresIn: 60 * 60 * 24 * 3, // sesi pengurus pendek: 3 hari
      updateAge: 60 * 60 * 12,
      freshAge: 60 * 5, // aksi kritis meminta login ulang dalam 5 menit terakhir
      // Mode mock: memori tidak dibagi antar instance serverless, jadi sesi divalidasi dari cookie bertanda tangan.
      ...(mock ? { cookieCache: { enabled: true, maxAge: 60 * 60 * 8 } } : {}),
    },
    rateLimit: { enabled: true, storage: mock ? 'memory' : 'database', window: 60, max: 30 },
    plugins: [
      twoFactor({ issuer: 'Lit Light' }),
      username({ displayUsername: false, minUsernameLength: 3, maxUsernameLength: 30 }),
      nextCookies(),
    ],
  } satisfies BetterAuthOptions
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
