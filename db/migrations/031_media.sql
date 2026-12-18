-- Berkas gambar unggahan (9j): isi disimpan di penyimpanan berkas (`src/lib/storage`), tabel ini hanya metadata.
-- Semua gambar sudah di-encode ulang ke WebP di server (tanpa EXIF), jadi mime selalu image/webp.
CREATE TABLE media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  mime text NOT NULL CHECK (mime = 'image/webp'),
  width integer NOT NULL CHECK (width > 0),
  height integer NOT NULL CHECK (height > 0),
  bytes integer NOT NULL CHECK (bytes > 0),
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Logo gereja kini merujuk ke media (kolom lama belum pernah terisi).
ALTER TABLE churches RENAME COLUMN logo_path TO logo_media_id;
ALTER TABLE churches
  ALTER COLUMN logo_media_id TYPE uuid USING NULL,
  ADD CONSTRAINT churches_logo_media_fk FOREIGN KEY (logo_media_id) REFERENCES media (id) ON DELETE SET NULL;
