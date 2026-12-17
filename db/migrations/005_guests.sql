-- Pertama kali datang (docs/spec.md §4.11): jawaban singkat untuk halaman sambutan + kartu tamu.
-- Kartu tamu memuat data pribadi: hanya pemegang guest.manage yang boleh membaca, dan dihapus otomatis (purge_after).
CREATE TABLE church_welcome (
  church_id uuid PRIMARY KEY REFERENCES churches (id) ON DELETE CASCADE,
  content jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE guests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  nickname text NOT NULL,
  wa text, -- 628…; opsional
  companions text NOT NULL DEFAULT '',
  interests text[] NOT NULL DEFAULT '{}',
  consent_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'dihubungi', 'selesai')),
  contacted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  purge_after timestamptz NOT NULL
);
CREATE INDEX guests_queue_idx ON guests (branch_id, status, created_at);
CREATE INDEX guests_purge_idx ON guests (purge_after);
