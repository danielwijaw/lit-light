-- Pengajuan layanan tanpa login (docs/spec.md §4.4). Dokumen fisik (KTP/KK/N1–N4) tidak pernah diunggah:
-- hanya checklist syarat yang dicentang pengurus. Tidak ada NIK/KK. Data pemohon dihapus 90 hari setelah ditutup,
-- atau 12 bulan sejak masuk bila tak pernah ditutup (purge_after, dijalankan cron harian).
CREATE TABLE service_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 300),
  lead_days integer NOT NULL DEFAULT 14 CHECK (lead_days BETWEEN 0 AND 365),
  checklist text[] NOT NULL DEFAULT '{}' CHECK (cardinality(checklist) <= 12),
  questions text[] NOT NULL DEFAULT '{}' CHECK (cardinality(questions) <= 6),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX service_types_name_idx ON service_types (branch_id, lower(name));

CREATE TABLE service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  type_id uuid NOT NULL REFERENCES service_types (id) ON DELETE RESTRICT,
  type_name text NOT NULL,
  applicant_name text NOT NULL CHECK (length(applicant_name) BETWEEN 1 AND 80),
  wa text NOT NULL CHECK (length(wa) BETWEEN 8 AND 20),
  details text NOT NULL DEFAULT '' CHECK (length(details) <= 1000),
  answers jsonb NOT NULL DEFAULT '[]',
  preferred_date date,
  status text NOT NULL DEFAULT 'diajukan'
    CHECK (status IN ('diajukan', 'diverifikasi', 'dijadwalkan', 'selesai', 'ditolak')),
  scheduled_on date,
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  checklist text[] NOT NULL DEFAULT '{}',
  checked integer[] NOT NULL DEFAULT '{}',
  token_hash text NOT NULL UNIQUE CHECK (length(token_hash) = 64),
  consent_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  purge_after timestamptz NOT NULL
);
CREATE INDEX service_requests_queue_idx ON service_requests (branch_id, status, created_at);
CREATE INDEX service_requests_purge_idx ON service_requests (purge_after);
