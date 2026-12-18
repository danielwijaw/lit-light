-- Foto "dipakai untuk" pada ringkasan keuangan publik (docs/spec.md §4.7, D-68): satu foto opsional per bulan,
-- { mediaId, width, height, alt } dari unggahan (`media`). Ikut snapshot yang diterbitkan bendahara.
ALTER TABLE finance_public_summaries ADD COLUMN photo jsonb;
