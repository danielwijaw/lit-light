import { createHash, randomBytes } from 'node:crypto'

/** Token acak 256-bit (base64url). Nilai mentah hanya ada di tautan/cookie; basis data menyimpan hash-nya. */
export const newToken = (): string => randomBytes(32).toString('base64url')
export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex')
/** Bentuk token sah (cegah query/cookie aneh sampai ke basis data). */
export const isTokenShape = (v: unknown): v is string =>
  typeof v === 'string' && /^[A-Za-z0-9_-]{43}$/.test(v)

export const LINK_TTL_DAYS = 7
export const DEVICE_COOKIE = 'll_perangkat'

/** Cookie singkat (2 menit) yang membawa tautan baru dari aksi pengurus ke halaman detail. */
export const NEW_LINK_COOKIE = 'll_tautan_baru'
