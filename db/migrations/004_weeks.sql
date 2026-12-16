-- Minggu Ini (docs/spec.md §4.0): satu baris per cabang per minggu (Senin–Minggu).
-- `draft` = isian sekretariat; `published` = snapshot yang dibaca publik, tidak berubah sampai diterbitkan ulang.
CREATE TABLE weeks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  starts_on date NOT NULL, -- hari Senin (WIB)
  draft jsonb NOT NULL,
  published jsonb,
  published_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (extract(isodow FROM starts_on) = 1),
  CHECK (published IS NULL OR published_at IS NOT NULL)
);
CREATE UNIQUE INDEX weeks_branch_starts_idx ON weeks (branch_id, starts_on);
