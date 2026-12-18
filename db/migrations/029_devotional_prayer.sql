-- "Doa hari ini" pada renungan (kanvas HurufBesar): opsional, tampil di halaman publik bila diisi.
ALTER TABLE devotionals ADD COLUMN prayer text NOT NULL DEFAULT '';
