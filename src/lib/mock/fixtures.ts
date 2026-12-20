import type { ThemeId } from '@/lib/theme/presets'

// Data FIKTIF untuk demo/presentasi. Tidak ada data jemaat asli. Dipakai oleh mode mock (USE_MOCK_DATA=true)
// dan `pnpm db:seed`.

export const DEMO_ADMIN = {
  id: 'demo-admin',
  name: 'Admin Demo',
  username: 'admin',
  email: 'admin@demo.litlight.test',
  password: 'demo-lit-light-2026',
  // hash scrypt dari Better Auth untuk password di atas (diverifikasi di fixtures.test.ts)
  passwordHash:
    '4e029fa3b78add71c81c3718e1bb08c5:041ae37d65a5d873830618d404fa96030e0077721865b47534a3d841f53499fd391d8445f10ee28ab52f9d0158fdda8ccfc0c18cc1382054a217d2644d07285c',
}

// Sekretaris yang hanya memegang SATU cabang: memperlihatkan pembatasan per cabang. Password sama dengan admin.
export const DEMO_SECRETARY = {
  id: 'demo-secretary',
  name: 'Sekretaris Demo',
  username: 'sekretaris',
  email: 'sekretaris@demo.litlight.test',
  password: DEMO_ADMIN.password,
  passwordHash: DEMO_ADMIN.passwordHash,
}

export const DEMO_BRANCHES = [
  { id: '00000000-0000-4000-8000-0000000000b1', name: 'Cabang Pusat' },
  { id: '00000000-0000-4000-8000-0000000000b2', name: 'Cabang Timur' },
] as const

export const DEMO_GRANTS: Record<string, { role: string; branchId: string | null }[]> = {
  [DEMO_ADMIN.id]: [{ role: 'church_admin', branchId: null }],
  [DEMO_SECRETARY.id]: [{ role: 'secretary', branchId: DEMO_BRANCHES[0].id }],
}

export const DEMO_CHURCH = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Gereja Pelita Kasih (Demo)',
  tagline: 'Contoh data fiktif untuk memperlihatkan Lit Light.',
  city: 'Kota Contoh',
  address: 'Jl. Contoh No. 1, Kota Contoh',
  officeHours: 'Senin–Jumat, 09.00–15.00',
  officeWa: '6281234567890',
  greeterName: 'Tim Penyambut',
  logoMediaId: null as string | null,
  theme: 'laut' as ThemeId, // demo = preset Laut (D-62)
  serviceTimes: [
    { dayOfWeek: 0, startTime: '07:00', label: 'Ibadah Raya I' },
    { dayOfWeek: 0, startTime: '09:30', label: 'Ibadah Raya II' },
    { dayOfWeek: 0, startTime: '16:00', label: 'Ibadah Anak & Remaja' },
    { dayOfWeek: 3, startTime: '19:00', label: 'Doa Tengah Minggu' },
  ],
}

/** Akun pengurus demo selain admin/sekretaris (yang sudah ada di fixtures). Sandi sama dengan admin. */
export const DEMO_EXTRA_STAFF = [
  {
    id: 'demo-treasurer',
    name: 'Bendahara Demo',
    username: 'bendahara',
    email: 'bendahara@demo.litlight.test',
    role: 'treasurer',
    branchId: DEMO_BRANCHES[0].id,
  },
  {
    id: 'demo-pastor',
    name: 'Gembala Demo',
    username: 'gembala',
    email: 'gembala@demo.litlight.test',
    role: 'pastor',
    branchId: DEMO_BRANCHES[0].id,
  },
] as const

// Komsel demo (FIKTIF): wilayah umum saja, tanpa alamat rumah/kontak pribadi.
export const DEMO_KOMSEL = [
  {
    id: '00000000-0000-4000-8000-0000000000c1',
    branchId: DEMO_BRANCHES[0].id,
    name: 'Komsel Pemuda Terang',
    dayOfWeek: 5,
    startTime: '19:00',
    area: 'Kelurahan Contoh Utara',
    description: 'Pemuda dan mahasiswa. Santai, ada makan malam sederhana.',
    leaderNickname: 'Kak Dimas',
    status: 'aktif',
  },
  {
    id: '00000000-0000-4000-8000-0000000000c2',
    branchId: DEMO_BRANCHES[0].id,
    name: 'Komsel Keluarga Kasih',
    dayOfWeek: 3,
    startTime: '19:30',
    area: 'Perumahan Contoh Indah',
    description: 'Untuk keluarga muda, anak boleh ikut.',
    leaderNickname: 'Bu Rina',
    status: 'aktif',
  },
  {
    id: '00000000-0000-4000-8000-0000000000c3',
    branchId: DEMO_BRANCHES[1].id,
    name: 'Komsel Pria Tangguh',
    dayOfWeek: 6,
    startTime: '06:30',
    area: 'Kelurahan Contoh Timur',
    description: 'Sarapan dan sharing firman, sebelum bekerja.',
    leaderNickname: 'Pak Yosef',
    status: 'aktif',
  },
  {
    id: '00000000-0000-4000-8000-0000000000c4',
    branchId: DEMO_BRANCHES[1].id,
    name: 'Komsel Lansia Sukacita',
    dayOfWeek: 2,
    startTime: '10:00',
    area: 'Kelurahan Contoh Timur',
    description: 'Persekutuan siang untuk Opa dan Oma.',
    leaderNickname: '',
    status: 'aktif',
  },
] as const

// Isi Minggu Ini demo (FIKTIF). Tanggalnya mengikuti minggu berjalan saat dimuat.
export const DEMO_WEEK = {
  liturgicalName: '',
  services: [
    {
      label: 'Ibadah Raya I',
      time: '07:00',
      theme: 'Terang yang tidak padam',
      scriptureRef: 'Yohanes 1:5',
      preacher: 'Pdt. Contoh Satu',
      livestreamUrl: '',
      songs: ['Terang Dunia', 'Kudus Kudus Kudus'],
    },
    {
      label: 'Ibadah Raya II',
      time: '09:30',
      theme: 'Terang yang tidak padam',
      scriptureRef: 'Yohanes 1:5',
      preacher: 'Pdt. Contoh Satu',
      livestreamUrl: 'https://www.youtube.com/@contoh-demo',
      songs: ['Terang Dunia', 'Kudus Kudus Kudus', 'Besar Setia-Mu'],
    },
  ],
  announcements: [
    { kind: 'umum' as const, text: 'Latihan paduan suara Kamis pukul 19.00 di ruang utama.' },
    { kind: 'sukacita' as const, text: 'Selamat atas kelahiran putra keluarga Contoh.' },
  ],
}

// Nomor FIKTIF (bukan nomor nyata) untuk memperlihatkan tombol WA penyambut di mode demo.
export const DEMO_WELCOME = { waContact: '628100000000' }
