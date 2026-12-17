-- Hak subjek data: anonimkan (data pribadi dihapus, tahun lahir & status tetap untuk statistik) atau hapus permanen.
ALTER TABLE members ADD COLUMN anonymized_at timestamptz;
