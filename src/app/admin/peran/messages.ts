export const OK: Record<string, string> = { diberi: 'Peran diberikan.', dicabut: 'Peran dicabut.' }
export const GALAT: Record<string, string> = {
  izin: 'Anda tidak punya izin untuk ini.',
  isian: 'Pilihan belum valid. Admin Gereja tanpa cabang; peran lain wajib memilih cabang.',
  sudah: 'Orang ini sudah memegang peran itu.',
  akun: 'Akun tidak ditemukan.',
  diri: 'Peran Admin Gereja milik Anda sendiri tidak bisa dicabut di sini. Minta Admin Gereja lain.',
  terakhir: 'Ini Admin Gereja terakhir. Beri peran itu ke orang lain dulu.',
}

export const branchLabel = (branches: { id: string; name: string }[], id: string | null) =>
  id === null ? 'Semua cabang' : (branches.find((b) => b.id === id)?.name ?? 'Cabang lain')
