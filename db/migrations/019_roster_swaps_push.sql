-- Permintaan tukar dari jemaat (disetujui pengurus) dan langganan push personal per perangkat tertaut.
-- Satu permintaan terbuka per penugasan. Menghapus penugasan/perangkat menghapus turunannya.
CREATE TABLE ministry_swaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES ministry_assignments (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ministry_swaps_open_idx ON ministry_swaps (assignment_id) WHERE status = 'open';

-- Terpisah dari push_subscriptions (publik, per topik): ini hanya untuk pengingat jadwal ke satu perangkat.
CREATE TABLE device_push (
  device_id uuid PRIMARY KEY REFERENCES devices (id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE CHECK (length(endpoint) <= 500 AND endpoint ~ '^https://'),
  p256dh text NOT NULL CHECK (length(p256dh) <= 200),
  auth text NOT NULL CHECK (length(auth) <= 100),
  created_at timestamptz NOT NULL DEFAULT now()
);
