-- Renungan (docs/spec.md §4.6): satu tulisan per tanggal tayang. Terbit + tanggal tayang di depan = terjadwal.
-- branch_id NULL = renungan seluruh gereja (hanya Admin Gereja). Gambar menunggu penyimpanan file (D-19).
CREATE TABLE devotionals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES branches (id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(title) <= 120),
  publish_on date NOT NULL,
  verse_ref text NOT NULL DEFAULT '' CHECK (length(verse_ref) <= 60),
  verse_quote text NOT NULL DEFAULT '' CHECK (length(verse_quote) <= 300),
  verse_attribution text NOT NULL DEFAULT '' CHECK (length(verse_attribution) <= 60),
  body text NOT NULL DEFAULT '' CHECK (length(body) <= 6000),
  author text NOT NULL DEFAULT '' CHECK (length(author) <= 80),
  status text NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'terbit')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX devotionals_public_idx ON devotionals (publish_on DESC) WHERE status = 'terbit';
CREATE INDEX devotionals_branch_idx ON devotionals (branch_id, publish_on DESC);
