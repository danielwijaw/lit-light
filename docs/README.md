# docs/ — peta & kepemilikan

Ditulis untuk AI agent atau manusia tanpa ingatan sesi sebelumnya. Aturan kerja ada di `../AGENTS.md`; alur kontribusi untuk orang luar (manual dan vibe coding, plus tabel "mengubah apa → dokumen mana ikut berubah") ada di `../CONTRIBUTING.md`; file ini hanya peta.

## Kepemilikan topik (satu topik = satu dokumen)

| File | Pemilik topik | Bukan tempat untuk |
|---|---|---|
| `progress.md` | **Mulai di sini.** Status, tugas berikutnya, keputusan final (D-xx), fase & checklist, pertanyaan terbuka, known issues, log sesi | Detail fitur, aturan desain |
| `spec.md` | Produk: tujuan, model akses, multi cabang, modul & perilakunya, skema data, stack, riset produk (kompetitor, norma gereja, PWA, Neon, Alkitab) | Keamanan/PDP detail, aturan visual, status kerja |
| `design.md` | Prinsip & identitas visual, persona, tema & palet, tipografi, aksesibilitas, bahasa UI, susunan layar & alur (beranda Minggu Ini, Siapkan Minggu, halaman tambahan) | Data model, keamanan |
| `security.md` | Standar (OWASP Top 10:2025, UU PDP, PP 33/2026, dll), threat model, kontrol teknis, header/CSP, supply chain, checklist PDP, temuan & pengecualian | Fitur produk |
| `install.md` | Memasang, mengisi database, cadangan & pemulihan, checklist sebelum dibuka (termasuk PSE), pembaruan | Fitur, kontrol keamanan |
| `landing.md` | Landing page promo (bukan situs gereja): audiens & persona, riset (putaran 1–2), arah desain "Warta", copy, SEO/kinerja, penukar `LANDING_ONLY` dan 404-nya, fase L0–L4 | Fitur produk, token visual |
| `incident.md` | Langkah dan template saat insiden data pribadi (selaras PP 33/2026) | Kontrol pencegahan (ada di `security.md`) |

Kalau satu hal menyentuh dua topik (mis. persetujuan data jemaat): **perilaku fitur** di `spec.md`, **kewajiban hukum/kontrol** di `security.md`, dan keduanya saling menautkan — jangan menulis ulang isinya.

## Prioritas kalau sumber bertentangan

1. Kode + git (kebenaran faktual — dokumen yang salah diperbaiki di perubahan yang sama)
2. `progress.md` §1 Keputusan
3. `security.md` (kewajiban hukum/keamanan menang atas keinginan fitur)
4. `spec.md`, `design.md`
5. Riwayat chat (yang tidak kamu punya)

## Aturan memecah dokumen

Dokumen dipecah **hanya** kalau sudah sulit dipakai (patokan: >400 baris, atau satu modul punya banyak aturan sendiri) **dan** owner setuju. Caranya: buat folder `docs/<area>/` (mis. `docs/design/tokens.md`, `docs/design/page-builder.md`), pindahkan isinya (bukan menyalin), sisakan ringkasan + tautan di dokumen induk, lalu perbarui tabel di atas.
