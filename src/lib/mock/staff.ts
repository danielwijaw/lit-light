import { DEMO_ADMIN, DEMO_SECRETARY } from './fixtures'

// Akun pengurus mode demo (FIKTIF), bisa diubah di memori. Login tetap dibaca Better Auth dari basis
// data memorinya; daftar ini hanya untuk layar kelola akun/peran, dan diubah berbarengan oleh staff-accounts.
export type MockStaff = {
  userId: string
  name: string
  username: string | null
  email: string
  mustChangePassword: boolean
  disabled: boolean
}

let registry: Map<string, MockStaff> | null = null

export const mockStaff = () =>
  (registry ??= new Map(
    [DEMO_ADMIN, DEMO_SECRETARY].map((u) => [
      u.id,
      {
        userId: u.id,
        name: u.name,
        username: u.username,
        email: u.email,
        mustChangePassword: false,
        disabled: false,
      },
    ]),
  ))

/** Hanya untuk tes. */
export function resetMockStaff() {
  registry = null
}
