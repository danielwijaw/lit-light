-- QRIS statis per cabang (D-59). Yang disimpan teks isi QR (bukan gambar); nama merchant & NMID diturunkan server saat
-- diajukan agar penyetuju memeriksa penerimanya. Perubahan = maker-checker, sama seperti rekening (024).
CREATE TABLE giving_qris (
  branch_id uuid PRIMARY KEY REFERENCES branches (id) ON DELETE CASCADE,
  payload text NOT NULL CHECK (length(payload) BETWEEN 40 AND 600),
  merchant text NOT NULL CHECK (length(merchant) BETWEEN 1 AND 80),
  city text NOT NULL DEFAULT '' CHECK (length(city) <= 40),
  nmid text NOT NULL DEFAULT '' CHECK (length(nmid) <= 40),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE giving_qris_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('set', 'remove')),
  payload text NOT NULL DEFAULT '',
  merchant text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  nmid text NOT NULL DEFAULT '',
  proposed_by text NOT NULL,
  proposed_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu', 'disetujui', 'ditolak')),
  decided_by text,
  decided_at timestamptz,
  CHECK (action = 'remove' OR (length(payload) BETWEEN 40 AND 600 AND merchant <> ''))
);
CREATE INDEX giving_qris_proposals_pending_idx ON giving_qris_proposals (branch_id, status, proposed_at);
