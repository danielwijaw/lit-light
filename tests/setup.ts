import { vi } from 'vitest'

// Tes berjalan di luar permintaan Next.js: `cookies()` tidak boleh melempar. Berkas tes yang butuh cookie memakai mock sendiri.
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
  headers: async () => new Headers(),
}))

// Pemilih cabang (Admin Gereja) memuat daftar cabang; tes yang memeriksa daftar itu memakai mock sendiri.
vi.mock('@/lib/data/branches', () => ({
  listBranches: async () => [
    { id: 'b1', name: 'Cabang Pusat' },
    { id: 'b2', name: 'Cabang Timur' },
  ],
}))
