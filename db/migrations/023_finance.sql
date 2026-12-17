-- Keuangan sederhana per cabang (docs/spec.md §4.9). Nominal rupiah bulat. Tidak ada data per jemaat:
-- persembahan dicatat sebagai total (mis. "Persembahan Minggu"), bukan per orang.
CREATE TABLE finance_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  kind text NOT NULL CHECK (kind IN ('masuk', 'keluar')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX finance_categories_name_idx ON finance_categories (branch_id, kind, lower(name));

CREATE TABLE finance_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES finance_categories (id) ON DELETE RESTRICT,
  occurred_on date NOT NULL,
  amount bigint NOT NULL CHECK (amount > 0 AND amount <= 100000000000),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 200),
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX finance_transactions_idx ON finance_transactions (branch_id, occurred_on);

-- Saldo awal (sebelum bulan pertama yang dicatat) dan bulan yang sudah ditutup.
CREATE TABLE finance_settings (
  branch_id uuid PRIMARY KEY REFERENCES branches (id) ON DELETE CASCADE,
  opening_balance bigint NOT NULL DEFAULT 0 CHECK (opening_balance BETWEEN -100000000000 AND 100000000000),
  opening_month text NOT NULL DEFAULT '1970-01' CHECK (opening_month ~ '^\d{4}-(0[1-9]|1[0-2])$')
);
CREATE TABLE finance_periods (
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  period text NOT NULL CHECK (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  closed_by text,
  closed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (branch_id, period)
);
