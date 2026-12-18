-- Profil gereja diperluas + tema per gereja (design.md §8 G4–G5). Kolom di `churches` (satu baris per gereja), bukan tabel baru.
ALTER TABLE churches
  ADD COLUMN city text NOT NULL DEFAULT '',
  ADD COLUMN address text NOT NULL DEFAULT '',
  ADD COLUMN office_hours text NOT NULL DEFAULT '',
  ADD COLUMN office_wa text NOT NULL DEFAULT '',
  ADD COLUMN greeter_name text NOT NULL DEFAULT '',
  ADD COLUMN logo_path text, -- diisi oleh unggah berkas (fase 9j)
  ADD COLUMN theme text NOT NULL DEFAULT 'pelita'
    CHECK (theme IN ('pelita', 'garam', 'zaitun', 'senja', 'laut', 'kayu-salib'));
