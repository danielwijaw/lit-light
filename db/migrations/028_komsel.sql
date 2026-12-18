-- Komsel (kelompok sel) per cabang. Sengaja TANPA alamat rumah dan TANPA kontak pribadi pemimpin:
-- hanya wilayah (teks umum) dan nama panggilan; kontak publik lewat WhatsApp kantor gereja.
CREATE TABLE komsel (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  name text NOT NULL,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time time NOT NULL,
  area text NOT NULL,
  description text NOT NULL DEFAULT '',
  leader_nickname text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif', 'disembunyikan')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX komsel_branch_idx ON komsel (branch_id, status);
