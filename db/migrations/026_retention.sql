-- Masa simpan data sensitif yang dapat diatur per cabang (security.md §7). Berlaku untuk data baru;
-- batas atas 12 bulan / 365 hari. Tanpa baris = nilai bawaan di kode.
CREATE TABLE retention_settings (
  branch_id uuid PRIMARY KEY REFERENCES branches (id) ON DELETE CASCADE,
  guest_months int NOT NULL DEFAULT 12 CHECK (guest_months BETWEEN 1 AND 12),
  prayer_closed_days int NOT NULL DEFAULT 90 CHECK (prayer_closed_days BETWEEN 1 AND 365),
  prayer_open_months int NOT NULL DEFAULT 12 CHECK (prayer_open_months BETWEEN 1 AND 12),
  request_closed_days int NOT NULL DEFAULT 90 CHECK (request_closed_days BETWEEN 1 AND 365),
  request_open_months int NOT NULL DEFAULT 12 CHECK (request_open_months BETWEEN 1 AND 12),
  updated_at timestamptz NOT NULL DEFAULT now()
);
