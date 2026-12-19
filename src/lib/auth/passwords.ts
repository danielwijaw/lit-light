import { randomInt } from 'node:crypto'
import { z } from 'zod'

export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 128

// Sandi sederhana diizinkan (D-70), tapi yang paling sering ditebak ditolak. Daftar sengaja pendek dan di kode.
const COMMON = new Set(
  [
    '12345678',
    '123456789',
    '1234567890',
    '87654321',
    '11111111',
    '00000000',
    '12341234',
    'password',
    'password1',
    'password123',
    'passw0rd',
    'qwertyui',
    'qwerty123',
    'qwertyuiop',
    'abcd1234',
    'abc12345',
    'iloveyou',
    'sandi123',
    'katasandi',
    'kata sandi',
    'gereja123',
    'gerejaku',
    'jesus123',
    'jesuslove',
    'yesusmengasihi',
    'haleluya',
    'haleluya123',
    'immanuel',
    'tuhanyesus',
    'tuhanbaik',
    'litlight',
    'lit-light',
    'litlight123',
    'admin123',
    'adminadmin',
    'indonesia',
    'indonesia123',
    'bismillah',
  ].map((s) => s.toLowerCase()),
)

export type PasswordProblem = 'pendek' | 'panjang' | 'umum' | 'sama_pengguna'

/** Memeriksa sandi baru. Hanya panjang, daftar sandi umum, dan kemiripan dengan nama pengguna. */
export function checkPassword(password: string, username?: string): PasswordProblem | null {
  if (password.length < MIN_PASSWORD_LENGTH) return 'pendek'
  if (password.length > MAX_PASSWORD_LENGTH) return 'panjang'
  const lower = password.toLowerCase()
  if (COMMON.has(lower)) return 'umum'
  if (/^(.)\1+$/.test(password)) return 'umum'
  if (username && lower === username.toLowerCase()) return 'sama_pengguna'
  return null
}

export const PASSWORD_PROBLEM_TEXT: Record<PasswordProblem, string> = {
  pendek: `Kata sandi minimal ${MIN_PASSWORD_LENGTH} karakter.`,
  panjang: `Kata sandi terlalu panjang (maksimal ${MAX_PASSWORD_LENGTH} karakter).`,
  umum: 'Kata sandi itu terlalu mudah ditebak. Pilih yang lain.',
  sama_pengguna: 'Kata sandi tidak boleh sama dengan nama pengguna.',
}

// Tanpa huruf/angka yang mudah tertukar (0/O, 1/l/I) karena sandi sementara dibacakan atau diketik ulang.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** Sandi sementara 12 karakter acak (kriptografis), ditampilkan sekali ke Admin Gereja. */
export function generateTempPassword(length = 12): string {
  let out = ''
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)]
  return out
}

/** Nama pengguna: huruf kecil, angka, titik, garis bawah; 3–30 karakter. Disimpan huruf kecil. */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Nama pengguna minimal 3 karakter.')
  .max(30, 'Nama pengguna maksimal 30 karakter.')
  .regex(/^[a-z0-9_.]+$/, 'Nama pengguna hanya huruf, angka, titik, dan garis bawah.')

/** Email internal sintetis untuk akun tanpa email; domain `.invalid` tidak pernah bisa dikirimi apa pun. */
export const syntheticEmail = (username: string) => `${username}@pengurus.litlight.invalid`
