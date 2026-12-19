import { getAuth } from '@/lib/auth/auth'
import { generateTempPassword, syntheticEmail } from '@/lib/auth/passwords'
import { getEnv } from '@/lib/env'
import { mockStaff } from '@/lib/mock/staff'
import { listStaff } from './grants'

// Akun pengurus dibuat/diatur Admin Gereja (D-70): tanpa email, WhatsApp, atau OTP. Semua lewat adapter internal
// Better Auth, jadi satu kode untuk Postgres dan basis data memori mode demo.

const ctx = async () => (await getAuth().$context) as unknown as AuthContext

// Bentuk minimal yang dipakai; tipe bawaan Better Auth belum mengenal kolom tambahan kita.
type AuthContext = {
  password: { hash(password: string): Promise<string> }
  adapter: {
    findOne<T>(q: { model: string; where: { field: string; value: unknown }[] }): Promise<T | null>
  }
  internalAdapter: {
    createUser(user: Record<string, unknown>): Promise<{ id: string }>
    linkAccount(account: Record<string, unknown>): Promise<unknown>
    updatePassword(userId: string, hash: string): Promise<void>
    updateUser(userId: string, data: Record<string, unknown>): Promise<unknown>
    deleteUserSessions(userId: string): Promise<void>
  }
}

export type CreateStaffResult =
  { status: 'ok'; userId: string; password: string } | { status: 'username_taken' }

/** Membuat akun + sandi sementara acak. Sandi hanya dikembalikan sekali ke pemanggil; tidak disimpan dan tidak dicatat. */
export async function createStaffAccount(input: {
  name: string
  username: string
}): Promise<CreateStaffResult> {
  const c = await ctx()
  const taken = await c.adapter.findOne({
    model: 'user',
    where: [{ field: 'username', value: input.username }],
  })
  if (taken) return { status: 'username_taken' }

  const password = generateTempPassword()
  const email = syntheticEmail(input.username)
  let user: { id: string }
  try {
    user = await c.internalAdapter.createUser({
      name: input.name,
      email,
      username: input.username,
      emailVerified: true,
      mustChangePassword: true,
    })
  } catch {
    // Balapan dua admin dengan nama sama: batas unik database yang menang.
    return { status: 'username_taken' }
  }
  await c.internalAdapter.linkAccount({
    accountId: user.id,
    providerId: 'credential',
    userId: user.id,
    password: await c.password.hash(password),
  })
  if (getEnv().USE_MOCK_DATA) {
    mockStaff().set(user.id, {
      userId: user.id,
      name: input.name,
      username: input.username,
      email,
      mustChangePassword: true,
      disabled: false,
    })
  }
  return { status: 'ok', userId: user.id, password }
}

export type ResetPasswordResult =
  { status: 'ok'; password: string } | { status: 'no_user' } | { status: 'disabled' }

/** Sandi sementara baru: wajib diganti saat masuk berikutnya, dan semua sesi akun itu dicabut. */
export async function resetStaffPassword(userId: string): Promise<ResetPasswordResult> {
  const c = await ctx()
  const user = await c.adapter.findOne<{ id: string; disabledAt?: Date | null }>({
    model: 'user',
    where: [{ field: 'id', value: userId }],
  })
  if (!user) return { status: 'no_user' }
  if (user.disabledAt) return { status: 'disabled' }
  const password = generateTempPassword()
  await c.internalAdapter.updatePassword(userId, await c.password.hash(password))
  await c.internalAdapter.updateUser(userId, { mustChangePassword: true })
  await c.internalAdapter.deleteUserSessions(userId)
  if (getEnv().USE_MOCK_DATA) {
    const m = mockStaff().get(userId)
    if (m) m.mustChangePassword = true
  }
  return { status: 'ok', password }
}

export type SetDisabledResult = 'ok' | 'no_user' | 'self' | 'last_admin'

/**
 * Menonaktifkan (sesi dicabut, tidak bisa masuk) atau mengaktifkan lagi. Tidak boleh menonaktifkan diri sendiri
 * ataupun Admin Gereja terakhir yang aktif. Pemeriksaan terakhir bukan atomik; syaratnya dua admin saling
 * menonaktifkan dalam detik yang sama, dan diri sendiri sudah ditolak.
 */
export async function setStaffDisabled(
  userId: string,
  disabled: boolean,
  actorId: string,
): Promise<SetDisabledResult> {
  if (disabled && userId === actorId) return 'self'
  const staff = await listStaff()
  const target = staff.find((s) => s.userId === userId)
  if (!target) return 'no_user'
  if (disabled) {
    const isAdmin = target.grants.some((g) => g.role === 'church_admin')
    const otherActiveAdmin = staff.some(
      (s) => s.userId !== userId && !s.disabled && s.grants.some((g) => g.role === 'church_admin'),
    )
    if (isAdmin && !otherActiveAdmin) return 'last_admin'
  }
  const c = await ctx()
  await c.internalAdapter.updateUser(userId, { disabledAt: disabled ? new Date() : null })
  if (disabled) await c.internalAdapter.deleteUserSessions(userId)
  if (getEnv().USE_MOCK_DATA) {
    const m = mockStaff().get(userId)
    if (m) m.disabled = disabled
  }
  return 'ok'
}

/** Menandai sandi sementara sudah diganti (dipanggil setelah Better Auth mengganti sandinya). */
export async function clearMustChangePassword(userId: string): Promise<void> {
  const c = await ctx()
  await c.internalAdapter.updateUser(userId, { mustChangePassword: false })
  if (getEnv().USE_MOCK_DATA) {
    const m = mockStaff().get(userId)
    if (m) m.mustChangePassword = false
  }
}
