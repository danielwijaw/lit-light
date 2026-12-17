-- Arsip jemaat per cabang (pindah/keluar/meninggal/lainnya): left_on sudah ada; alasan wajib bila tanggal terisi.
-- Data tidak dihapus: jemaat keluar dari daftar aktif, laporan, dan pilihan keluarga, tetapi bisa dipulihkan.
ALTER TABLE member_branches
  ADD COLUMN left_reason text CHECK (left_reason IN ('pindah', 'keluar', 'meninggal', 'lainnya')),
  ADD CONSTRAINT member_branches_left_chk CHECK ((left_on IS NULL) = (left_reason IS NULL));
