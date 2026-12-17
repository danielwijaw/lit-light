-- Pengumuman & kabar jemaat (docs/spec.md §4.6). Tampil di situs selama periode (starts_on..ends_on, WIB).
-- Sukacita/dukacita hanya tampil bila keluarga mengizinkan (family_consent); tanpa penyebab kematian/info kesehatan.
-- branch_id NULL = seluruh gereja (hanya Admin Gereja).
CREATE TABLE announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES branches (id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'umum' CHECK (kind IN ('umum', 'sukacita', 'dukacita')),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  body text NOT NULL DEFAULT '' CHECK (length(body) <= 600),
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  status text NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'terbit')),
  family_consent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on)
);
CREATE INDEX announcements_public_idx ON announcements (starts_on, ends_on) WHERE status = 'terbit';
CREATE INDEX announcements_branch_idx ON announcements (branch_id, starts_on DESC);
