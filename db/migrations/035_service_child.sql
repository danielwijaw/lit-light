-- 11b (D-73): jenis layanan "anak" + data anak (nama, tanggal lahir) pada pengajuan, agar pengurus bisa menambahkan
-- anak ke family tree setelah pengajuan Selesai. Tanpa kontak anak; dihapus bersama pengajuan (masa simpan).
ALTER TABLE service_types DROP CONSTRAINT IF EXISTS service_types_kind_check;
ALTER TABLE service_types
  ADD CONSTRAINT service_types_kind_check CHECK (kind IN ('lainnya', 'baptis', 'sidi', 'nikah', 'anak'));
ALTER TABLE service_requests DROP CONSTRAINT IF EXISTS service_requests_kind_check;
ALTER TABLE service_requests
  ADD CONSTRAINT service_requests_kind_check CHECK (kind IN ('lainnya', 'baptis', 'sidi', 'nikah', 'anak')),
  ADD COLUMN child_name text CHECK (child_name IS NULL OR char_length(child_name) BETWEEN 1 AND 120),
  ADD COLUMN child_born_on date,
  ADD CONSTRAINT service_requests_child_pair CHECK ((child_name IS NULL) = (child_born_on IS NULL));
