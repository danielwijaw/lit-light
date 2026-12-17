-- Perangkat jemaat tanpa kata sandi (docs/spec.md §3): pengurus mengirim tautan sekali pakai (7 hari) lewat WhatsApp,
-- jemaat membuka di HP, peramban menyimpan token perangkat (cookie httpOnly). Token hanya disimpan sebagai hash.
-- Dari perangkat itu jemaat mengonfirmasi/menolak jadwal pelayanan dan mengisi tanggal berhalangan.
CREATE TABLE device_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (length(token_hash) = 64),
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE INDEX device_links_member_idx ON device_links (member_id);

CREATE TABLE devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (length(token_hash) = 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX devices_member_idx ON devices (member_id);

-- Tanggal berhalangan melayani (generator & pengurus menghormatinya).
CREATE TABLE blockouts (
  member_id uuid NOT NULL REFERENCES members (id) ON DELETE CASCADE,
  on_date date NOT NULL,
  PRIMARY KEY (member_id, on_date)
);
