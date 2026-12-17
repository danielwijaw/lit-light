-- Jemaat & rumah tangga (docs/spec.md §4.2). TANPA NIK/KK/KTP (D-11). Alamat di level rumah tangga.
-- Satu orang satu baris; keanggotaan cabang di member_branches (M:N, spec §3). Data pribadi: hanya member.read/write.
CREATE TABLE households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  address text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  nickname text NOT NULL DEFAULT '',
  sex text CHECK (sex IN ('L', 'P')),
  birth_day smallint CHECK (birth_day BETWEEN 1 AND 31),
  birth_month smallint CHECK (birth_month BETWEEN 1 AND 12),
  birth_year smallint CHECK (birth_year BETWEEN 1900 AND 2100),
  wa text CHECK (wa ~ '^628[0-9]{7,12}$'),
  life_status text NOT NULL DEFAULT 'hidup' CHECK (life_status IN ('hidup', 'meninggal')),
  baptized_on date,
  sidi_on date,
  married_on date,
  household_id uuid REFERENCES households (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (birth_day IS NULL OR birth_month IS NOT NULL)
);
CREATE INDEX members_name_idx ON members (lower(full_name), id);
CREATE INDEX members_household_idx ON members (household_id);

CREATE TABLE member_branches (
  member_id uuid NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'tetap' CHECK (status IN ('tetap', 'simpatisan', 'melayani', 'pindahan')),
  is_primary boolean NOT NULL DEFAULT false,
  joined_on date,
  left_on date,
  PRIMARY KEY (member_id, branch_id)
);
CREATE INDEX member_branches_branch_idx ON member_branches (branch_id, member_id);
