-- Format surat & piagam tersimpan (Fase 14, D-74). Milik seluruh gereja; format bawaan hidup di kode
-- (`src/lib/letters/builtin.ts`), tabel ini hanya format yang disalin/dibuat pengurus. Tanpa data jemaat:
-- isinya teks dengan penanda `{{nama}}` dst. yang diisi saat cetak, di peramban.
CREATE TABLE letter_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES churches (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('baptis', 'sidi', 'nikah')),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  paper text NOT NULL DEFAULT 'A4' CHECK (paper IN ('A4', 'A5')),
  show_logo boolean NOT NULL DEFAULT true,
  signer_title text NOT NULL DEFAULT '' CHECK (length(signer_title) <= 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX letter_templates_name_idx ON letter_templates (church_id, lower(name));
