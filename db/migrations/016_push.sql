-- PWA push (docs/spec.md §4.10). Langganan publik tanpa login: tidak ada nama/akun, hanya endpoint + kunci + topik.
-- Push personal (perangkat tertaut) menyusul di Fase 4. Tidak ada topik persembahan/keuangan.
CREATE TABLE push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE CHECK (length(endpoint) <= 500 AND endpoint ~ '^https://'),
  p256dh text NOT NULL CHECK (length(p256dh) <= 200),
  auth text NOT NULL CHECK (length(auth) <= 100),
  topics text[] NOT NULL DEFAULT '{}' CHECK (topics <@ ARRAY['renungan', 'pengumuman']),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_subscriptions_branch_idx ON push_subscriptions (branch_id);

-- Catatan pengiriman agar satu hal tidak dikirim dua kali (cron terpanggil ulang, simpan ulang).
CREATE TABLE push_dispatches (
  topic text NOT NULL,
  ref text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (topic, ref)
);
