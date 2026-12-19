-- Kebersihan media (Fase 13, D-75): berkas yang tak dirujuk slot mana pun ditandai dulu (`marked_at`), baru dihapus
-- setelah masa tenggang. Berkas ditandai tetap dilayani, jadi bila dipakai lagi cukup tanda dilepas.
ALTER TABLE media ADD COLUMN marked_at timestamptz;
CREATE INDEX media_marked_idx ON media (marked_at) WHERE marked_at IS NOT NULL;

-- Gerbang tugas berkala: satu baris per tugas, dipakai agar cron harian hanya menjalankannya tiap N hari.
CREATE TABLE job_runs (
  job text PRIMARY KEY CHECK (length(job) BETWEEN 1 AND 60),
  last_run_at timestamptz NOT NULL
);
