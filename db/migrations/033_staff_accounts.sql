-- Akun pengurus dibuat Admin Gereja (D-70): masuk dengan nama pengguna, sandi sementara wajib diganti,
-- akun bisa dinonaktifkan. Kolom di bawah dikelola Better Auth (plugin `username` + additionalFields);
-- src/lib/auth/schema.test.ts menjaganya tetap sinkron.
ALTER TABLE "user" ADD COLUMN "username" text UNIQUE;
ALTER TABLE "user" ADD COLUMN "mustChangePassword" boolean NOT NULL DEFAULT false;
ALTER TABLE "user" ADD COLUMN "disabledAt" timestamptz;

-- Pembatasan percobaan masuk per nama pengguna (hash, tanpa IP). Baris lama dibuang saat dicek.
CREATE TABLE login_attempts (
  id bigserial PRIMARY KEY,
  key_hash text NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX login_attempts_key_idx ON login_attempts (key_hash, attempted_at);
