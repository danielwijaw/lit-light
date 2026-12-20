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
  listBranchDetails: async () => [
    { id: 'b1', name: 'Cabang Pusat', address: '', mapsUrl: '' },
    { id: 'b2', name: 'Cabang Timur', address: '', mapsUrl: '' },
  ],
  listOtherBranches: async () => [{ id: 'b2', name: 'Cabang Timur', address: '', mapsUrl: '' }],
}))

// next/font/google hanya berfungsi lewat kompiler Next; di tes cukup objek dengan className/variable.
const fakeFont = () => ({ className: 'font-test', variable: 'var-test', style: {} })
vi.mock('next/font/google', () => ({
  Plus_Jakarta_Sans: fakeFont,
  Barlow_Condensed: fakeFont,
  Literata: fakeFont,
}))

// Header/footer publik memuat identitas situs lewat fungsi ber-`'use cache'`; di luar Next, `cacheLife`/`cacheTag` tak tersedia.
// Berkas tes yang memeriksa tag memakai mock-nya sendiri (vi.fn), yang menang atas yang ini.
vi.mock('next/cache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/cache')>()),
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}))
