-- Lokasi cabang untuk footer publik: alamat dan (opsional) tautan Google Maps. Alamat gereja bukan data pribadi jemaat.
ALTER TABLE branches
  ADD COLUMN address text NOT NULL DEFAULT '',
  ADD COLUMN maps_url text NOT NULL DEFAULT '';
