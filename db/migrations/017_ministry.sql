-- Penatalayanan (docs/spec.md §4.5), potongan 1: peran, tim (pool) per peran, dan jadwal manual per tanggal.
-- Perangkat tertaut, konfirmasi/tukar, generator, dan push personal menyusul. Peran berlaku untuk semua ibadah di cabang.
CREATE TABLE ministry_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  headcount int NOT NULL DEFAULT 1 CHECK (headcount BETWEEN 1 AND 20),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ministry_roles_name_idx ON ministry_roles (branch_id, lower(name));

CREATE TABLE ministry_pool (
  role_id uuid NOT NULL REFERENCES ministry_roles (id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, member_id)
);
CREATE INDEX ministry_pool_member_idx ON ministry_pool (member_id);

-- Tanpa FK ke pool: mengeluarkan orang dari tim hanya membuang jadwal mendatang, riwayat tetap.
CREATE TABLE ministry_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES ministry_roles (id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  service_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'swapped')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role_id, service_date, member_id)
);
CREATE INDEX ministry_assignments_date_idx ON ministry_assignments (branch_id, service_date);
CREATE INDEX ministry_assignments_member_idx ON ministry_assignments (member_id, service_date);
