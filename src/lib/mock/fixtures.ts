// Data FIKTIF untuk demo/presentasi. Tidak ada data jemaat asli. Dipakai oleh mode mock (USE_MOCK_DATA=true)
// dan `pnpm db:seed`.

export const DEMO_ADMIN = {
  id: 'demo-admin',
  name: 'Admin Demo',
  email: 'admin@demo.litlight.test',
  password: 'demo-lit-light-2026',
  // hash scrypt dari Better Auth untuk password di atas (diverifikasi di fixtures.test.ts)
  passwordHash:
    '4e029fa3b78add71c81c3718e1bb08c5:041ae37d65a5d873830618d404fa96030e0077721865b47534a3d841f53499fd391d8445f10ee28ab52f9d0158fdda8ccfc0c18cc1382054a217d2644d07285c',
}

export const DEMO_CHURCH = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Gereja Pelita Kasih (Demo)',
  tagline: 'Contoh data fiktif untuk memperlihatkan Lit Light.',
  serviceTimes: [
    { dayOfWeek: 0, startTime: '07:00', label: 'Ibadah Raya I' },
    { dayOfWeek: 0, startTime: '09:30', label: 'Ibadah Raya II' },
    { dayOfWeek: 0, startTime: '16:00', label: 'Ibadah Anak & Remaja' },
    { dayOfWeek: 3, startTime: '19:00', label: 'Doa Tengah Minggu' },
  ],
}
