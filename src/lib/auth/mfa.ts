import type { Grant } from './permissions'

/** Peran yang memegang uang atau mengelola akun pengurus: MFA sangat dianjurkan (tidak wajib). */
const SENSITIVE = new Set(['church_admin', 'treasurer'])

export const needsMfaReminder = (grants: readonly Grant[], enabled: boolean) =>
  !enabled && grants.some((g) => SENSITIVE.has(g.role))

/** Rahasia untuk entri manual diambil dari URI otpauth (kunci `secret`). */
export const secretFromUri = (uri: string) => {
  try {
    return new URL(uri).searchParams.get('secret') ?? ''
  } catch {
    return ''
  }
}
