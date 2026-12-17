-- 5b: jenis layanan punya "jenis catatan" (baptis/sidi/nikah) agar penyelesaian bisa mengisi tanggal di data jemaat;
-- pengajuan boleh ditautkan ke satu jemaat (dilepas bila jemaat dihapus) dan menyimpan lead time saat diajukan.
ALTER TABLE service_types
  ADD COLUMN kind text NOT NULL DEFAULT 'lainnya' CHECK (kind IN ('lainnya', 'baptis', 'sidi', 'nikah'));
ALTER TABLE service_requests
  ADD COLUMN kind text NOT NULL DEFAULT 'lainnya' CHECK (kind IN ('lainnya', 'baptis', 'sidi', 'nikah')),
  ADD COLUMN lead_days integer NOT NULL DEFAULT 0 CHECK (lead_days BETWEEN 0 AND 365),
  ADD COLUMN member_id uuid REFERENCES members (id) ON DELETE SET NULL;
CREATE INDEX service_requests_member_idx ON service_requests (member_id) WHERE member_id IS NOT NULL;
