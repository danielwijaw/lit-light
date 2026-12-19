import type { Permission } from '@/lib/auth/permissions'

// Isi notifikasi pengurus sengaja tetap di kode: pemanggil hanya memilih jenis, jadi tidak ada jalan bagi nama,
// nomor HP, atau isi pengajuan untuk ikut masuk ke notifikasi (AGENTS.md §4) — yang juga lewat push service pihak ketiga.
export const NOTIFICATION_KINDS = {
  pengajuan: {
    title: 'Ada pengajuan layanan baru',
    body: 'Buka daftar pengajuan untuk melihat dan menindaklanjuti.',
    url: '/admin/pengajuan',
    permission: 'service_request.manage',
  },
  usulan_rekening: {
    title: 'Usulan rekening menunggu persetujuan',
    body: 'Perubahan rekening persembahan butuh persetujuan Anda sebagai admin kedua.',
    url: '/admin/keuangan/publik',
    permission: 'giving.approve',
  },
  usulan_qris: {
    title: 'Usulan QRIS menunggu persetujuan',
    body: 'Perubahan QRIS persembahan butuh persetujuan Anda sebagai admin kedua.',
    url: '/admin/keuangan/publik',
    permission: 'giving.approve',
  },
  belum_konfirmasi: {
    title: 'Ada pelayan yang belum konfirmasi jadwal',
    body: 'Beberapa penugasan belum dijawab. Buka rekap untuk menghubungi atau menggantinya.',
    url: '/admin/penatalayanan/rekap',
    permission: 'schedule.manage',
  },
  gambar_akan_dihapus: {
    title: 'Ada gambar tak terpakai yang akan dihapus',
    body: 'Gambar yang tidak dipakai di mana pun dihapus dalam 3 hari. Unduh dulu bila perlu cadangan.',
    url: '/admin/media-bersih',
    permission: 'user.manage',
  },
  // Dikirim ke pemilik akun (bukan berdasarkan izin): sinyal keamanan bila reset itu tidak Anda duga.
  sandi_direset: {
    title: 'Kata sandi akun Anda direset',
    body: 'Admin Gereja mereset kata sandi Anda. Bila ini tidak Anda duga, segera hubungi Admin Gereja.',
    url: '/admin/keamanan',
    permission: null,
  },
} as const satisfies Record<
  string,
  { title: string; body: string; url: string; permission: Permission | null }
>

export type NotificationKind = keyof typeof NOTIFICATION_KINDS
