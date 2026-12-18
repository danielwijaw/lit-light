-- Wizard awal "Persiapan situs" (kanvas Tema): langkah terakhir yang selesai (0 = belum mulai, 5 = selesai) dan
-- ukuran huruf bawaan untuk jemaat. Gereja yang sudah ada dianggap selesai; `db:init` mengisi 0.
ALTER TABLE churches
  ADD COLUMN setup_step smallint NOT NULL DEFAULT 5 CHECK (setup_step BETWEEN 0 AND 5),
  ADD COLUMN text_scale text NOT NULL DEFAULT 'besar' CHECK (text_scale IN ('normal', 'besar', 'sangat-besar'));
