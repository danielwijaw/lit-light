-- Hubungan keluarga & persetujuan (docs/spec.md §4.2–4.3, security.md §4).
-- parent_of: person_a adalah orang tua person_b. spouse_of: tak berarah, disimpan person_a < person_b agar tak ganda.
CREATE TABLE relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_a uuid NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  person_b uuid NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('parent_of', 'spouse_of')),
  subtype text NOT NULL CHECK (subtype IN ('kandung', 'angkat', 'tiri', 'wali', 'menikah', 'cerai', 'janda_duda')),
  married_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (person_a <> person_b),
  CHECK (type <> 'spouse_of' OR person_a < person_b),
  CHECK ((type = 'parent_of' AND subtype IN ('kandung', 'angkat', 'tiri', 'wali'))
      OR (type = 'spouse_of' AND subtype IN ('menikah', 'cerai', 'janda_duda'))),
  UNIQUE (person_a, person_b, type)
);
CREATE INDEX relationships_b_idx ON relationships (person_b);

-- Persetujuan per tujuan; ditarik = withdrawn_at terisi (riwayat tetap ada). Untuk anak: granted_by = orang tua/wali tertaut.
CREATE TABLE consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('warta', 'ulang_tahun', 'foto', 'kontak')),
  method text NOT NULL CHECK (method IN ('lisan', 'form', 'kertas')),
  granted_by uuid REFERENCES members (id) ON DELETE SET NULL,
  recorded_by text NOT NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  withdrawn_at timestamptz,
  CHECK (withdrawn_at IS NULL OR withdrawn_at >= granted_at)
);
CREATE UNIQUE INDEX consents_active_idx ON consents (member_id, purpose) WHERE withdrawn_at IS NULL;
CREATE INDEX consents_member_idx ON consents (member_id);
