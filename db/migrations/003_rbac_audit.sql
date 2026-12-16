-- Cabang, peran pengurus per cabang, dan audit log append-only.

CREATE TABLE branches (
  id uuid PRIMARY KEY,
  church_id uuid NOT NULL REFERENCES churches (id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX branches_church_idx ON branches (church_id);

-- Admin Gereja = lintas cabang (branch_id NULL); peran lain wajib terikat satu cabang.
CREATE TABLE user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('church_admin', 'secretary', 'treasurer', 'pastor')),
  branch_id uuid REFERENCES branches (id) ON DELETE CASCADE,
  granted_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((role = 'church_admin') = (branch_id IS NULL))
);
CREATE UNIQUE INDEX user_roles_unique_idx
  ON user_roles (user_id, role, COALESCE(branch_id, '00000000-0000-0000-0000-000000000000'));
CREATE INDEX user_roles_user_idx ON user_roles (user_id);

-- Tanpa FK ke user: jejak audit tetap ada walau akun dihapus. Tanpa data pribadi (nama, kontak, dll).
CREATE TABLE audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  at timestamptz NOT NULL DEFAULT now(),
  actor_user_id text,
  action text NOT NULL,
  target_type text,
  target_id text,
  branch_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX audit_log_at_idx ON audit_log (at DESC, id DESC);

CREATE FUNCTION audit_log_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log bersifat append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_no_change
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();
CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_append_only();
