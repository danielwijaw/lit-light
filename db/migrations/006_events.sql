-- Kalender gereja (docs/spec.md §4.5). Waktu lokal WIB (tanpa DST), jadi tanggal + jam disimpan terpisah.
-- branch_id NULL = acara seluruh gereja (hanya Admin Gereja yang boleh mengubah).
CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES branches (id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  starts_on date NOT NULL,
  start_time time NOT NULL,
  end_time time,
  repeat text NOT NULL DEFAULT 'none' CHECK (repeat IN ('none', 'weekly')),
  repeat_until date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time IS NULL OR end_time > start_time),
  CHECK (repeat_until IS NULL OR (repeat = 'weekly' AND repeat_until >= starts_on))
);
CREATE INDEX events_branch_idx ON events (branch_id, starts_on);
