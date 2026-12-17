-- Permohonan doa (docs/spec.md §4.12): bisa berisi data kesehatan, jadi hanya pemegang prayer.read yang membaca.
-- Dihapus otomatis: purge_after = 12 bulan sejak masuk; saat ditutup dipercepat menjadi 90 hari sejak ditutup.
CREATE TABLE prayer_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  name text CHECK (name IS NULL OR length(name) <= 60), -- NULL = tanpa nama
  wa text,                                              -- 628…; opsional, hanya bila ingin dihubungi
  share_in_bulletin boolean NOT NULL DEFAULT false,
  consent_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'didoakan', 'ditutup')),
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  purge_after timestamptz NOT NULL
);
CREATE INDEX prayer_queue_idx ON prayer_requests (branch_id, status, created_at);
CREATE INDEX prayer_purge_idx ON prayer_requests (purge_after);
