-- Pokok doa warta: teks pendek yang ditulis pengurus TANPA detail pribadi (isi permohonan asli tidak pernah tampil publik).
ALTER TABLE prayer_requests
  ADD COLUMN bulletin_text text CHECK (bulletin_text IS NULL OR length(bulletin_text) BETWEEN 1 AND 160);
