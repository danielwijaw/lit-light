-- Halaman publik Keuangan & persembahan (docs/spec.md §4.7). Bukan payment gateway: hanya menampilkan ringkasan
-- yang diterbitkan bendahara dan cara memberi. Perubahan rekening = maker-checker (pengaju ≠ penyetuju).
CREATE TABLE finance_public_summaries (
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  period text NOT NULL CHECK (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  totals jsonb NOT NULL,
  stories jsonb NOT NULL DEFAULT '[]',
  published_by text,
  published_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (branch_id, period)
);

CREATE TABLE giving_settings (
  branch_id uuid PRIMARY KEY REFERENCES branches (id) ON DELETE CASCADE,
  visibility text NOT NULL DEFAULT 'publik' CHECK (visibility IN ('publik', 'tautan', 'sembunyi')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE giving_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  bank text NOT NULL CHECK (length(bank) BETWEEN 1 AND 40),
  number text NOT NULL CHECK (number ~ '^[0-9]{5,25}$'),
  holder text NOT NULL CHECK (length(holder) BETWEEN 1 AND 80),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 120),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE giving_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('add', 'replace', 'remove')),
  channel_id uuid REFERENCES giving_channels (id) ON DELETE SET NULL,
  bank text NOT NULL DEFAULT '',
  number text NOT NULL DEFAULT '',
  holder text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  proposed_by text NOT NULL,
  proposed_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu', 'disetujui', 'ditolak')),
  decided_by text,
  decided_at timestamptz,
  CHECK (action = 'remove' OR (bank <> '' AND number ~ '^[0-9]{5,25}$' AND holder <> '')),
  CHECK (action = 'add' OR channel_id IS NOT NULL OR status <> 'menunggu')
);
CREATE INDEX giving_proposals_pending_idx ON giving_proposals (branch_id, status, proposed_at);
