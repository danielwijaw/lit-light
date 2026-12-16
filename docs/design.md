# Desain — Lit Light

> Pemilik topik: prinsip visual, tema & palet, tipografi, aksesibilitas, bahasa UI, UX page builder.
> Status: arah & aturan. Mockup visual belum dibuat (lihat `progress.md`).

## 1. Prinsip

- Terasa seperti **warta gereja yang dibuat dengan kasih oleh pengurus**, bukan dashboard SaaS.
- **Humanis, lembut, Indonesia.** Hindari ciri "kelihatan AI": gradien ungu-biru neon, glassmorphism, blob abstrak, ikon emoji sebagai dekorasi, foto stok generik, kartu seragam tanpa hierarki.
- Foto asli jemaat/gedung, ilustrasi garis tangan sederhana (pelita, garam, roti), sudut membulat lembut, bayangan tipis, tekstur kertas halus di warta.
- Mobile-first: mayoritas jemaat membuka dari HP Android.

## 1a. Logo

- Pelita minyak (cokelat kayu `#8A5A36`/`#5B3A22`) dengan nyala amber (`#E8A33D`, inti `#F7D48A`) di atas kartu krem `#FBF7F0` bersudut bulat. File: `assets/brand/logo.svg` (ikon), `assets/brand/social-preview.{svg,png}` (1280×640, huruf Plus Jakarta Sans).
- Logo selalu dengan latar kartu krem supaya terbaca di mode terang & gelap. Jangan diberi gradien/efek.

## 2. Tema & palet

Dipilih dari **kartu pratinjau**, bukan color picker hex.

| Preset | Nuansa |
|---|---|
| **Pelita** (default) | krem kertas `#FBF7F0` + amber lampu `#E8A33D` + cokelat kayu |
| Garam | putih bersih + abu hangat + biru tua |
| Zaitun | krem + hijau zaitun + cokelat |
| Senja | peach lembut + terakota + ungu tua |
| Laut | putih + biru laut + pasir |
| Kayu Salib | netral gelap + emas lembut (mode gelap) |

- **Dari logo:** unggah logo → 3 usulan palet dari warna logo.
- **Kustom (mode Lengkap):** 1 warna utama + 1 aksen → skala 50–900 dan warna permukaan/teks dibangkitkan otomatis.
- **Penjaga kontras:** setiap kombinasi dicek WCAG AA (teks ≥4,5:1); kalau gagal, warna digeser otomatis dan pengurus diberi tahu dengan bahasa biasa.
- **Musim gerejawi (opsional, otomatis per tanggal):** Adven ungu, Natal putih-emas, Pra-Paskah ungu, Paskah putih-emas, Pentakosta merah, masa biasa hijau. Hanya aksen yang berubah. Bisa dimatikan; kalender bisa disesuaikan per denominasi.
- **Per cabang:** mewarisi tema gereja, boleh override.
- **Teknis:** token = CSS variables (`--ll-primary-50…900`, `--ll-accent-*`, `--ll-surface`, `--ll-text`, `--ll-radius`, …) di-inject dari `church_settings.theme` / `branches.theme_override`; Tailwind v4 membaca variable; template warta 9:16 memakai token yang sama.

## 3. Tipografi

- Tiga pasangan preset: **Hangat** (sans humanis + serif untuk renungan), **Modern** (sans saja), **Klasik** (serif judul + sans isi). Kandidat: Plus Jakarta Sans (OFL) untuk sans, Literata/Source Serif (OFL) untuk serif. Dimuat via `next/font`.
- Ukuran publik: Normal 16px / **Besar 18px (default)** / Sangat besar 20px. Admin 16px. Satuan `rem` supaya ikut setelan HP.

## 4. Aksesibilitas

- WCAG 2.2 AA: kontras teks ≥4,5:1, fokus keyboard terlihat, label pada setiap input.
- Target sentuh ≥48px; satu aksi utama per layar; label teks di samping ikon.
- Tanpa animasi yang wajib; hormati `prefers-reduced-motion`.

## 5. UX page builder — "orang tua bisa"

1. **Bukan kanvas bebas:** halaman = tumpukan blok dari atas ke bawah. Tiap blok ≤5 isian dan 2–3 varian tampilan bergambar.
2. **Mulai dari template:** Tentang Kami, Jadwal & Lokasi, Kegiatan, Pelayanan Anak/Pemuda, Galeri, Halaman Kosong — sudah berisi contoh.
3. **Edit langsung di pratinjau:** klik teks → ketik; klik gambar → "Ganti foto" (galeri/kamera, otomatis dikompres & dipotong).
4. **Tombol besar & sedikit:** Tambah bagian · ⬆⬇ Pindah (drag hanya tambahan untuk desktop) · Sembunyikan · Hapus (bisa dibatalkan).
5. **Aman dari salah klik:** simpan otomatis sebagai draf, tombol "Terbitkan" terpisah, riwayat versi, batal/ulang.
6. **Pratinjau HP dulu**, bisa ganti ke tampilan laptop.
7. **Wizard awal 5 langkah (≤10 menit):** nama & logo → warna → jadwal ibadah → cabang/alamat → QRIS/rekening & no. WA. Hasilnya homepage langsung jadi.
8. **Dua mode:** Sederhana (default) dan Lengkap (semua blok & pengaturan lanjutan).
9. **Bantuan di tempat:** tooltip 1 kalimat, video pendek per fitur, empty state yang menuntun ("Belum ada jadwal bulan ini. Buat otomatis?").
10. **Patokan lulus:** pengurus sepuh bisa membuat dan menerbitkan satu halaman tanpa dibantu (uji kegunaan, lihat `progress.md`).

## 6. Bahasa UI

- Hangat, sopan, sehari-hari: "Shalom, selamat datang", "Jadwal Bapak/Ibu minggu ini", "Ajukan pelayanan", "Tambah bagian", "Terbitkan", "Terima kasih, pengurus akan menghubungi lewat WhatsApp".
- Hindari jargon: Submit, Dashboard, User, Hero, CTA, Section, Slug.
- Format Indonesia: "Minggu, 20 Desember 2026", jam "06.00", "Rp1.250.000", sapaan Bapak/Ibu/Sdr./Sdri.
- Tombol WhatsApp sebagai saluran kontak utama.

## 7. Belum dikerjakan

- 2–3 arah visual (beranda publik, warta 9:16, form pengajuan, kalender, editor halaman) untuk dipilih owner sebelum coding UI.
- Nilai warna lengkap tiap preset (skala 50–900) setelah arah visual dipilih.
