-- Profil gereja minimal (Fase 1 akan memperluas: cabang, tema, dll). Jadwal ibadah rutin.
CREATE TABLE churches (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  tagline text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE service_times (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES churches (id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0 = Minggu
  start_time time NOT NULL,
  label text NOT NULL
);
CREATE INDEX service_times_church_idx ON service_times (church_id, day_of_week, start_time);
