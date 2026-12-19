-- 12b: foto opsional pada renungan (diunggah lewat pipeline media: WebP, tanpa EXIF). Deskripsi (alt) wajib bila ada foto.
-- Foto yang dihapus dari media melepas rujukan ini (ON DELETE SET NULL); `image_alt` ikut dikosongkan oleh aplikasi.
ALTER TABLE devotionals
  ADD COLUMN image_media_id uuid REFERENCES media (id) ON DELETE SET NULL,
  ADD COLUMN image_alt text CHECK (image_alt IS NULL OR char_length(image_alt) BETWEEN 1 AND 160);
CREATE INDEX devotionals_image_idx ON devotionals (image_media_id) WHERE image_media_id IS NOT NULL;
