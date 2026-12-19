-- Notifikasi internal pengurus (D-71, spec §4.18). Satu baris per penerima (penerima ditentukan saat notifikasi
-- dibuat dari peran + izin, jadi tidak ada tabel penerima terpisah). Isi generik dari kode, tanpa data pribadi.
CREATE TABLE staff_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  branch_id uuid REFERENCES branches (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (length(kind) BETWEEN 1 AND 40),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (length(body) <= 200),
  url text NOT NULL CHECK (url ~ '^/[^/]' AND length(url) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX staff_notifications_user_idx ON staff_notifications (user_id, created_at DESC);

-- Langganan push perangkat pengurus: terikat akun, terpisah dari langganan publik (push_subscriptions).
-- Satu perangkat = satu endpoint; masuk dengan akun lain di perangkat yang sama memindahkan langganannya.
CREATE TABLE staff_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE CHECK (length(endpoint) <= 500 AND endpoint ~ '^https://'),
  p256dh text NOT NULL CHECK (length(p256dh) <= 200),
  auth text NOT NULL CHECK (length(auth) <= 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX staff_push_subscriptions_user_idx ON staff_push_subscriptions (user_id);
