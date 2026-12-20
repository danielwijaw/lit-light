# Desain — Lit Light

> Pemilik topik: prinsip visual & identitas, persona, tema & palet, tipografi, aksesibilitas, bahasa UI, susunan layar & alur (beranda Minggu Ini, Siapkan Minggu, halaman tambahan).
> Status: arah & aturan + mockup v2 di kanvas desain: https://claude.ai/artifact/DUQxhjRZYwn9NgpDkzTaab — owner memilih arah **A "Papan"** (17 Des 2026, D-29); beranda & mode tayang sudah mengikutinya.

## 1. Prinsip

- Terasa seperti **warta gereja yang dibuat dengan kasih oleh pengurus**, bukan dashboard SaaS atau landing page.
- **Hidup tiap minggu.** Beranda berganti isi setiap pekan dari pekerjaan sekretariat (Minggu Ini, `spec.md` §4.0) — bukan halaman statis "Selamat datang".
- **Identitas = papan warta.** Metafora pembawa identitas adalah papan di depan/dalam gereja yang isinya diganti tiap minggu (tanggal, tema, jam, nomor/judul lagu). Panel papan, angka tegas, dan pergantian mingguan adalah ciri visual Lit Light; identitas ini harus tetap jalan di keenam preset warna.
- **Humanis, lembut, Indonesia.** Hindari ciri "kelihatan AI": gradien ungu-biru neon, glassmorphism, blob abstrak, ikon emoji sebagai dekorasi, foto stok generik, kartu seragam tanpa hierarki.
- **Anti-generik (hasil kritik mockup v1):** jangan hero "foto besar + Selamat datang + 2 tombol"; jangan label ALL-CAPS di atas setiap judul, meta dengan titik tengah di mana-mana, atau panah di setiap tombol; jangan kit kartu seragam. Krem + serif + cokelat adalah pola desain AI paling umum — boleh hanya sebagai preset Pelita, bukan identitas.
- **Tidak terasa "jualan".** Persembahan tidak pernah di beranda atau notifikasi (`spec.md` §4.7); ajakan utama adalah datang, ikut dari rumah, dan terhubung.
- Foto asli jemaat/gedung, ilustrasi garis tangan sederhana (pelita, garam, roti), sudut membulat lembut, bayangan tipis, tekstur kertas halus di warta.
- Mobile-first: mayoritas jemaat membuka dari HP Android.

## 1a. Logo

- Pelita minyak (cokelat kayu `#8A5A36`/`#5B3A22`) dengan nyala amber (`#E8A33D`, inti `#F7D48A`) di atas kartu krem `#FBF7F0` bersudut bulat. File: `assets/brand/logo.svg` (ikon), `assets/brand/social-preview.png` (1280×640, gaya landing "Warta": papan biru + tangkapan layar demo; unggah di GitHub → Settings → Social preview; `social-preview.svg` adalah versi lama bergaya krem).
- Logo selalu dengan latar kartu krem supaya terbaca di mode terang & gelap. Jangan diberi gradien/efek.

## 1b. Persona (siapa memasang, mengoperasikan, membaca)

| Siapa | Kebutuhan / kecemasan | Implikasi desain |
|---|---|---|
| Gembala | Merawat jemaat; tidak mau dicap "jualan" | Antrean tamu & permohonan doa, persembahan transparan & tidak menonjol |
| Majelis/penatua | Keputusan & laporan | Ringkasan kehadiran & keuangan yang bisa diterbitkan |
| Sekretariat (operator, sering 50+) | Input sekali, tidak takut salah | Wizard "Siapkan Minggu", nilai terisi dari minggu lalu, pratinjau HP, bahasa sehari-hari |
| Pemuda multimedia (pemasang) | Cepat, hasil bagus, tidak repot | Wizard awal 10 menit, tema, mode tayang, gambar story |
| Bendahara | Aman, tidak dituduh | Maker-checker QRIS, ringkasan dari modul keuangan |
| Jemaat lansia | Bisa membaca & mendengar | Huruf besar, tombol Dengarkan, satu aksi per layar |
| Orang muda/Gen Z | Autentik, bisa dibagikan, ingin terlibat | Kartu ayat 9:16, Gabung pelayanan, nada santai-sopan |
| Orang tua dengan anak | Anak aman, ada kelas | Info Sekolah Minggu; foto anak hanya dengan izin |
| Tamu pertama | Baju, durasi, gaya ibadah, anak, parkir | "Pertama kali datang?" + kartu tamu |
| Publik/tetangga lain agama | Tidak merasa diserbu/dimintai uang | Nada ramah, tanpa ajakan agresif, persembahan tidak ditonjolkan |
| Sinode/denominasi | Satu standar banyak jemaat | Template denominasi (istilah, buku lagu), multi cabang |
| Kontributor OSS | Mudah menambah | Registry blok, docs, tes |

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
- **Netral di luar Pelita:** latar krem kertas hanya milik preset Pelita; preset lain memakai permukaan netral bersih supaya identitas papan, bukan warna krem, yang dikenali.
- **Teknis:** token = CSS variables (`--ll-primary-50…900`, `--ll-accent-*`, `--ll-surface`, `--ll-text`, `--ll-radius`, …) di-inject dari `churches.theme` (id preset, D-64; `branches.theme_override` belum ada); Tailwind v4 membaca variable; template warta 9:16 memakai token yang sama.

## 3. Tipografi

- Satu pasangan font tetap (belum ada pilihan pasangan Hangat/Modern/Klasik): Plus Jakarta Sans (OFL) untuk sans dan Literata (OFL) untuk serif judul warta. Dimuat via `next/font`.
- Ukuran publik: Normal 16px / **Besar 18px (default)** / Sangat besar 22px (sama dengan artboard HurufBesar). Admin 16px. Satuan `rem` supaya ikut setelan HP.
- **Angka papan:** Barlow Condensed 700 (OFL, via `next/font`, kelas `.num`/`.board-figure`) untuk tanggal, jam, dan nomor lagu; dipakai hemat, hanya di papan Minggu Ini, warta, dan slide tayang. Judul warta dan pratinjau tema memakai Literata.

## 4. Aksesibilitas

- WCAG 2.2 AA: kontras teks ≥4,5:1, fokus keyboard terlihat, label pada setiap input.
- Target sentuh ≥48px; satu aksi utama per layar; label teks di samping ikon.
- Tanpa animasi yang wajib; hormati `prefers-reduced-motion`. Aturan gerak (rasa "tidak murahan") ada di §4a.
- Pilihan ukuran huruf + tombol **Dengarkan** (suara bawaan perangkat) di renungan dan papan beranda; warta belum (`spec.md` §4.15).

## 4a. Gerak (D-63)

Kanvas v2 statis, jadi gerak ini tambahan di luar kanvas dan tidak boleh mengubah tampilan diam (piksel tetap 1:1). Tujuan: terasa mahal, bukan ramai. Aturan:

1. **Easing:** tidak linear; `ease-out` kuat `cubic-bezier(0.22, 1, 0.36, 1)` untuk masuk, `ease-in-out` ringan untuk berpindah.
2. **Durasi:** 150–300 ms (sentuhan 120–160 ms, panel/menu 200–250 ms). Tidak ada gerak 1 detik. Satu pengecualian: papan "berganti" saat minggu baru terbit, dipendekkan jadi ≤400 ms.
3. **Stagger:** daftar yang baru tampil (kartu beranda, baris admin) masuk berurutan dengan jeda 40–50 ms, **maksimal 6 item**, total ≤300 ms; sisanya langsung tampil. Hanya saat halaman dibuka, bukan tiap data berubah.
4. **Tekan:** tombol/kartu yang bisa diketuk menyusut ke `scale(0.97)` (tombol 48px ke atas; `0.96` untuk ikon kecil) saat ditekan, kembali ≤160 ms. Pegas sungguhan lewat `linear()` baru dipakai bila dukungan peramban cukup; sebelum itu cukup `cubic-bezier` dengan sedikit lonjakan.
5. **Titik asal:** menu/popover (Aa, pemilih cabang, menu situs) tumbuh dari tombolnya lewat `transform-origin` di sisi tombol, bukan dari tengah layar.
6. **Aman:** hanya `transform` dan `opacity` (tanpa animasi layout), semua di CSS (tanpa pustaka), dibungkus `@media (prefers-reduced-motion: no-preference)`; dengan reduced-motion hanya fade ≤100 ms atau tanpa gerak. Mode tayang proyektor hanya cross-fade 300 ms. Gerak tidak boleh menunda isi (isi tampil dulu, gerak mengikuti), dan tidak dipakai di jalur kritis berformulir.
7. **Satu tempat:** kelas utilitas `.press`, `.stagger`, `.pop` di `globals.css` + token durasi/easing; komponen memakainya, bukan menulis `transition` sendiri. Tes anti-drift memeriksa bahwa semua gerak ada di dalam blok `prefers-reduced-motion`.
8. **Tanda memuat (D-78):** (a) **bar progres tipis di atas layar** (`NavProgress`, garis aksen 3 px, gaya YouTube) menyala saat berpindah halaman atau ada permintaan (Server Action, API) lebih dari ~120 ms, merambat ke ±92% lalu penuh dan hilang; prefetch dan service worker tidak dihitung; jaring pengaman 15 dtk. (b) **Skeleton** (`Skeleton.tsx`: `PageSkeleton`, `HomeSkeleton`, `ListSkeleton`) menggantikan teks "Memuat…" di semua Suspense halaman dan di `app/loading.tsx`; kilau hanya transform, hilang bila reduced-motion; pembaca layar mendengar "Memuat…" (`role=status`).

## 4b. Header, footer, tautan & tombol (D-80)

- **Header:** halaman jelajah (warta, kalender, khotbah, pengumuman, renungan, komsel, keuangan, notifikasi, halaman tambahan) memakai `PublicHeader` yang sama: logo + nama + kota, Aa, menu. Halaman **alur** (form pengajuan, kartu tamu, satu renungan) memakai `PageHeader`: tombol kembali + judul, supaya jemaat fokus. Di bawah header, judul halaman selalu `PageIntro` (h1 + satu kalimat).
- **Footer:** satu `PublicFooter` untuk semua halaman (identitas, WhatsApp kantor, tautan Jelajahi/Layanan, cabang, privasi).
- **Tautan/tombol (`components/ui.ts`), hanya empat:** `BTN_PRIMARY` (aksi utama), `BTN_SECONDARY` (aksi pendamping, garis tepi), `LINK`/`LINK_INLINE` (pindah tempat, bergaris bawah), `NAV_LINK` (daftar menu/footer). Tombol = melakukan sesuatu (unduh, cetak, tonton, kirim); tautan = pindah halaman. Jangan membuat gaya baru di komponen.
- **Kartu yang seluruhnya tautan** (`CARD_LINK`): bingkai + latar berubah saat diarahkan dan selalu ada ajakan "Baca …"; jangan menautkan judulnya saja. Semua kontrol yang bisa ditekan berkursor `pointer` (CSS global).
- **Identitas:** nama dan logo gereja bila ada; jika belum, "Lit Light" dengan lambang pelita. Berlaku untuk header, footer, judul tab, ikon tab, dan kartu bagikan.

## 4c. Area pengurus /admin (D-82)

Satu bahasa tampilan untuk semua halaman pengurus; jangan membuat tata letak sendiri per halaman.

- **Kerangka:** sidebar kiri (ikon + label, kelompok Mingguan/Jemaat/Situs/Pengaturan, kartu akun + Keluar di bawah), bilah atas lengket (nama gereja, **pemilih cabang** sekali untuk seluruh admin, "Lihat situs"). Layar kecil: bilah atas dengan tombol Menu.
- **Halaman** = `AdminPage` (judul, deskripsi, tindakan di kanan judul dengan aksi utama = `BTN_PRIMARY` paling kanan, `back` untuk halaman anak) → `Panel` (kartu berjudul; `flush` untuk tabel) → isi. Lebar `wide` (6xl) untuk daftar/tabel, `narrow` (3xl) untuk formulir. Peran tak cukup → `NoAccess` (dalam kerangka yang sama).
- **Daftar** = `DataTable` (tabel di layar lebar, kartu berlabel di layar sempit; selalu ada `caption`) + `AdminPagination` ("Menampilkan 21–40 dari 135", nomor halaman, `?hal=`; 20 baris per halaman, `src/lib/pagination.ts`). Data besar (jemaat) dipaginasi di SQL (`pageMembers`: LIMIT/OFFSET + count); daftar kecil dipotong di memori. Kolom utama = judul; status = `Badge` (selalu berteks). Pencarian nama jemaat tetap lewat Server Action (nama tidak boleh masuk URL).
- **Pesan:** `Flash` (dari `?ok=`/`?galat=` + kamus per halaman) dan `Notice` (ok/error/warn/info); error = `role="alert"`.
- **Buat/ubah = halaman sendiri**, bukan formulir di bawah daftar: `/admin/<modul>/baru` dan `/admin/<modul>/[id]` (Renungan, Pengumuman, Khotbah, Kalender, Halaman, Komsel, Jenis layanan, Peran penatalayanan; Jemaat memakai `/baru` dan `/[id]/sunting`, dan `/[id]` jadi halaman detail dengan tombol "Ubah data" serta bagian-bagian sebagai kartu). Daftar hanya punya tombol utama "… baru" di kanan judul dan tombol `RowLink` "Sunting" per baris. Halaman formulir = `AdminPage` (`back` ke daftar) → `Panel` berisi form → `FormActions` (Simpan + Batal); hapus = `DangerZone` terpisah di dasar halaman sunting. Galat simpan kembali ke halaman form itu sendiri. Tidak ada tautan "Kembali ke dasbor" (sidebar sudah ada); halaman anak memakai `back`. Aksi yang menghapus/mencabut/menolak selalu merah (`DANGER_BTN` besar, `ROW_BTN_DANGER` di baris). Cabang, Jenis layanan, dan Peran penatalayanan ikut pola `/baru` + `/[id]`; halaman Terbit dan Persiapan situs memakai `AdminPage` + `Panel`. Wizard Siapkan Minggu: formulir langkah dalam satu kartu dengan bilah tombol di dasar (Kembali / Simpan dan keluar / Lanjut); editor halaman: header lengket dengan tautan kembali kecil, judul `h1`, tombol standar, aksi merusak merah. Pindah minggu di Siapkan Minggu = `WeekNav` (dua tombol berpanah).
- **Formulir:** kontrol seragam (tinggi 44px, batas jelas, fokus berwarna) diatur sekali di CSS `[data-admin]`; tombol memakai `BTN_PRIMARY`/`BTN_SECONDARY` yang sama dengan situs publik; kartu = `rounded-2xl border border-line bg-surface shadow-sm`.
- **Kotak masuk** (Pengajuan, Tamu, Doa): daftar bernomor `?hal=` di dalam `Panel`; Pengajuan berupa baris lipat (`<details>`: jenis, pemohon, tanggal, status; isi dan aksi di dalamnya), Tamu/Doa berupa baris dengan aksi langsung. Komsel, Layanan, Penatalayanan, Notifikasi masih kartu/lipatan sendiri dengan kerangka, tombol, dan pesan yang sama.
- **Lebar & kolom:** isi mengisi layar (`wide` hingga 100rem; `narrow` 5xl untuk formulir). Formulir memakai `.form-grid`: dua kolom di ≥768px, satu kolom di bawahnya; textarea, fieldset, div, dan kotak centang selalu selebar baris. Editor dengan pratinjau (format surat) menaruh pratinjau di sisi kanan di ≥1280px.
- **Konsistensi lebar:** hanya formulir buat/ubah (`/baru`, `/[id]`, `/sunting`, ganti sandi) yang `narrow`; daftar, laporan, dan halaman pengaturan memakai `wide`. Keuangan/Penatalayanan: bilah bulan/tanggal berbingkai, kartu ringkasan angka, isi dua kolom di ≥1280px.
- **Tabel ringkas:** daftar pengurus/peran dan format surat berupa `DataTable`; pengaturan per baris ada di halaman anak (`/peran/[userId]`, `/surat/format/[id]` dengan pratinjau data contoh). Dasbor hanya menampilkan 5 aktivitas terakhir; selengkapnya di **Log aktivitas** (`/admin/aktivitas`, Admin Gereja).

## 5. Susunan layar & alur

### 5a. Beranda "Minggu Ini" (HP dulu)
Di layar ≥640 px kolom ponsel (26,7 rem) tetap di tengah dan diberi **bingkai** di **semua halaman publik**: latar samping sedikit lebih gelap dari kertas, garis tepi + bayangan tipis di kiri-kanan (D-78, D-79), jadi terlihat disengaja, bukan macet di tengah. Bingkai satu pembungkus `.site-frame` di root layout; admin, papan tayang (`data-fullscreen`), dan cetak dikecualikan. Di HP tampilan tidak berubah.
```
[Logo] Nama gereja                          [Menu]
┌ Papan Minggu Ini ───────────────────────────────┐
│ Minggu, 20 Desember · Minggu Adven IV           │
│ Tema · ayat · pengkhotbah                       │
│ Jam ibadah (angka papan)                        │
│ Lagu: nomor/judul                               │
│ [Petunjuk arah]   [Ikut dari rumah]             │
└─────────────────────────────────────────────────┘
Baru pertama kali?  (baju, durasi, anak, parkir)
Pekan ini: Sen–Min (agenda)
Renungan hari ini  [Dengarkan] [Bagikan]
Kabar jemaat: pengumuman · ulang tahun (izin) · sukacita/dukacita
Komsel / Gabung pelayanan
Footer: alamat & peta · WA kantor · Keuangan & persembahan · Kebijakan privasi
```
- Jam & lokasi terjawab dalam ±15 detik tanpa gulir.
- Satu aksi utama per bagian. Tombol WA mengambang hanya bila gereja mengisi nomor penyambut.

### 5b. Siapkan Minggu (operator)
Wizard (6 langkah di kode; pokok doa berupa kartu pengantar, D-33; langkah 5 = tulisan untuk warta, D-66), nilai terisi dari minggu lalu, satu pertanyaan per layar, bisa disimpan setengah jalan: tema & ayat → lagu → petugas (otomatis, tinggal cek) → pengumuman & kabar jemaat → renungan dan teks warta → pokok doa → **Pratinjau HP** → **Terbitkan** → layar "Sudah terbit" dengan tombol *Salin teks WA*, *Buka mode tayang*, *Lihat warta*.

### 5c. Alur publik
- Tamu: tautan WA/Google → beranda → "Baru pertama kali?" → petunjuk arah / kartu tamu → konfirmasi hangat.
- Jemaat: status WA → renungan → Dengarkan / Bagikan.
- Didoakan: tautan "Minta didoakan" → form singkat → "Pengurus akan mendoakan; bila Bapak/Ibu mengisi nomor WA, pendeta bisa menghubungi."

### 5d. Halaman tambahan — "orang tua bisa"
Berlaku untuk halaman tambahan (`spec.md` §4.1). Untuk v1 (D-26) yang dikerjakan: no. 1, 2, 4, 6, 7, 9, 10; no. 3, 5, 8 menyusul di editor lengkap.

1. **Bukan kanvas bebas:** halaman = tumpukan blok dari atas ke bawah. Tiap blok ≤5 isian dan 2–3 varian tampilan bergambar.
2. **Mulai dari template:** Halaman baru, Tentang Kami, Jadwal & Lokasi, Pelayanan Anak — sudah berisi contoh (Kegiatan, Pemuda, Galeri belum).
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
- **Dukacita:** nada tenang dan hormat ("Telah dipanggil pulang ke rumah Bapa…" sesuai kebiasaan gereja), tanpa warna aksen meriah, tanpa ikon dekoratif.
- **Keuangan & persembahan:** buka dengan laporan ("Bulan lalu persembahan dipakai untuk…"), baru cara memberi; selalu sertakan "Tamu tidak perlu memberi. Kami senang Anda hadir." Hindari kata yang mendesak ("ayo memberi sekarang", "jangan lupa perpuluhan").

## 7. Mockup & yang belum dikerjakan

- **Mockup v2 (17 Des 2026):** beranda Minggu Ini arah A "Papan" (preset Laut, ubin angka jam & lagu) dan arah B "Lembar warta" (preset Zaitun, kertas bernomor edisi), Siapkan Minggu (langkah lagu + pratinjau HP), Sudah terbit (teks WA, slide, warta), mode tayang 16:9, Pertama kali datang + kartu tamu, Keuangan & persembahan, renungan huruf Sangat besar + Dengarkan. Template contoh: kharismatik. Angka papan: Barlow Condensed (OFL, kandidat). Artboard beranda v1 dihapus; Pengajuan, Warta, Masuk, Dasbor, Editor, Tema masih gaya v1.

- **Mockup v1** (17 Des 2026, kanvas: https://claude.ai/artifact/DUQxhjRZYwn9NgpDkzTaab): status & peta layar, beranda publik (HP), ajukan pelayanan (HP, interaktif), warta 9:16, masuk pengurus, beranda pengurus, susun halaman (interaktif), pilih warna (6 preset, interaktif). Masuk & beranda pengurus = target restyle dari kode yang sudah ada.
- Nilai warna 6 preset (kertas, krem, utama, utama tua, aksen, tinta, teks tombol) ada di artboard "Pilih warna"; jadikan sumber `src/lib/theme` saat mengerjakan token.
- Kalender, family tree, dan penatalayanan tidak punya artboard; dibuat dengan token dan kerangka yang sama. Skala 50–900 tiap preset dibangkitkan mesin tema.

## 8. Kesesuaian dengan kanvas v2 (Fase 9, aturan: 1:1, tanpa beda)

Sumber kebenaran visual = kanvas "Lit Light, arah desain v2" (https://claude.ai/artifact/DUQxhjRZYwn9NgpDkzTaab), 15 artboard. Kode meniru kanvas, bukan sebaliknya; yang tidak ada di kanvas memakai token dan kerangka yang sama. Cara verifikasi tiap layar: salin artboard jadi HTML statis (buang pembungkus `x-dc`), tampilkan berdampingan dengan halaman aplikasi pada lebar yang sama (390 HP / 1280 laptop), lalu samakan sampai tak ada beda terlihat.

**Gap (hasil audit 18 Des 2026):**

| # | Area | Kanvas | Aplikasi sekarang |
|---|---|---|---|
| G1 | Warna | Pelita `#8A5A36`/deep `#5B3A22`; Laut `#1F5F7A`/deep `#143F52`/aksen `#E2C394`; ada token `deep`, `ink`, `buttonText` | Nilai preset berbeda (Pelita utama `#7A4A28`, Laut `#0B5C7A`), tanpa token `deep` |
| G2 | Font | Plus Jakarta Sans (semua), Barlow Condensed (angka papan), Literata (judul warta, pratinjau tema) | Plus Jakarta Sans disebut tetapi tidak dimuat; angka papan monospace sistem; Literata tidak ada |
| G3 | Ukuran huruf | Tombol "Aa" di header + pilihan Normal/Besar/Sangat besar; renungan huruf sangat besar | Tidak ada |
| G4 | Tema per gereja | Preset dipilih per gereja (wizard "Pilih warna"); demo memakai Laut | **Selesai (9b):** `churches.theme`, `layout.tsx` membaca tema (cache + `updateTag('church')`); demo Laut, gereja baru Pelita; pemilih sederhana di `/admin/profil`, pemilih lengkap menunggu 9i |
| G5 | Profil gereja | Logo, kota di bawah nama, alamat, jam kantor, WhatsApp kantor, nama penyambut | **Data + form admin selesai (9b)**; logo bisa diunggah (9j); tampil di beranda/footer di 9d |
| G6 | Beranda | Header (logo, nama+kota, Aa, menu), papan dengan ubin angka jam dan lagu bernomor, Petunjuk arah, Ikut dari rumah, Baru pertama kali datang (ringkas), Pekan ini, Renungan hari ini (Dengarkan, Bagikan WA), Kabar jemaat (berduka/sukacita/ulang tahun), blok komsel, footer berisi alamat dan tautan | **Selesai (9d)**, dibandingkan berdampingan di 390 px (preset Laut). Blok kode di luar kanvas (Warta, Kalender, Khotbah, Pengumuman, Renungan, Notifikasi) dipindah ke menu header; Petugas hanya di Warta dan pratinjau pengurus. Beda yang disengaja: target sentuh ≥48px, tombol "Ikut dari rumah" memakai garis `board-muted` 50%, logo = ikon pelita sampai unggah logo (9j), teks contoh kanvas diganti isian gereja |
| G7 | Komsel | "Ada 9 komsel", Cari komsel terdekat | **Data + halaman `/komsel` + kelola admin selesai (9c)**; blok "Ada N komsel" + tombol di beranda dipasang di 9d |
| G8 | Pertama kali + kartu tamu | Judul "Senang sekali Bapak/Ibu mau datang", foto, 5 tanya-jawab, kartu "Mau kami sapa?" dengan chip minat, persetujuan 12 bulan, tautan WhatsApp penyambut **Selesai (9e)**: lima tanya-jawab, kartu "Mau kami sapa?" dengan chip minat (`ChipCheckbox`, tanpa JS), tautan WA penyambut. Foto sambutan terpasang sesudah 9j (D-67, editor `/admin/sambutan`) |
| G9 | Keuangan publik | Laporan bulan (Masuk/Dipakai, batang persen per kategori), "dipakai untuk" dengan foto, kartu Cara memberi (QRIS, Unduh QRIS, rekening + Salin), peringatan penerima **Selesai (9e)**: kartu laporan bulan terbaru, batang persen (kelas lebar statis per 5%, CSP), cerita "dipakai untuk", Unduh QRIS, Salin rekening, peringatan penerima; laporan lama dalam `<details>`. Foto "dipakai untuk" terpasang sesudah 9j (D-68, diunggah bendahara saat menerbitkan ringkasan). Mode demo tidak punya ringkasan/rekening, jadi kartu hanya diuji lewat tes unit |
| G10 | Renungan | Header Aa/A/A, judul 34px, tombol Dengarkan besar, kotak Doa hari ini, Bagikan WA **Selesai (9e)**: header dengan pemilih A/A/A (`TextSizeControl inline`), judul 34px, Dengarkan 60px, "Doa hari ini" (kolom `prayer`), Bagikan. Ukuran ditulis dalam rem terhadap akar 22px |
| G11 | Ajukan pelayanan | 6 jenis dalam kisi, catatan per jenis, form, layar terima kasih dengan ajakan notifikasi **Selesai (9e)**: satu halaman `/ajukan?jenis=<id>` (kisi tautan, catatan jenis, form), `/ajukan/<id>` lama dialihkan, layar terima kasih di halaman status. Mode demo tanpa jenis layanan, jadi kisi hanya diuji lewat tes unit |
| G12 | Warta story 9:16 | Latar krem, kartu Penata layanan/Ulang tahun/Pengumuman, Literata, "Halaman n dari 8" **Selesai (9f)**: satu halaman 9:16 per kelompok kartu (Ibadah, Penata layanan, Ulang tahun gelap, Pengumuman, Pokok doa), kepala logo + "Warta" + tanggal, kaki "Halaman n dari N", warna tema gereja. Beda: font bawaan Satori (Literata miring tidak dimuat), tanpa akun gereja di kaki |
| G13 | Tayang 16:9 | Papan biru dengan nama hari besar, 3 baris, titik penanda slide **Selesai (9f)**: nama gereja + kategori di atas, tanggal/jam besar (Barlow), judul, keterangan, titik penanda, cahaya pojok; ukuran dalam vw; tombol F layar penuh. Dicek di 1280×720 |
| G14 | Siapkan Minggu | 3 kolom (langkah, isi, pratinjau HP dengan garis kuning di bagian aktif), 6 langkah (tema, lagu, petugas, pengumuman, renungan, pokok doa), tersimpan otomatis, "pernah dinyanyikan" | **Selesai (9h)**: `Wizard` 3 kolom (langkah, isi, pratinjau HP 300 px dengan garis kuning di bagian aktif; mulai 1536 px, di bawahnya langkah jadi baris dan pratinjau di samping/bawah), 6 langkah, `SongList` bernomor, catatan "Pernah dinyanyikan". Beda: tersimpan tiap pindah langkah (bukan otomatis), pratinjau mengikuti isian tersimpan, lagu per ibadah, Renungan/Pokok doa hanya kartu pengantar (status minggu ini belum ditampilkan)
| G15 | Sudah terbit | Teks WA (balon hijau), slide pengumuman, warta (A5 + 9:16), tombol aksi **Selesai (9f)**: `/admin/minggu/terbit` (3 kartu: balon WA + Salin/Buka, pratinjau slide, warta + beranda); terbit dari Siapkan Minggu dialihkan ke sana. Halaman publik `/warta` hanya diubah di bagian gambar story |
| G16 | Masuk | Logo, nama gereja, catatan demo, galat **Selesai (9g)**: `AuthShell` 390 px (logo pelita 72 px, nama gereja, catatan demo, galat, bantuan), dipakai juga oleh halaman kode MFA |
| G17 | Kerangka admin (Dasbor) | Sidebar menu, banner demo, kartu "Lanjutkan persiapan situs", lencana MFA, kartu Peran/Jadwal/Aktivitas **Selesai (9g)**: `admin/layout.tsx` + `AdminNav` (sidebar 260 px, butir aktif gelap, kelompok Mingguan/Jemaat/Situs/Pengaturan, lencana pengajuan & usulan rekening, Keluar; layar kecil: tombol Menu), dasbor dengan kartu Peran/Jadwal/Aktivitas, lencana MFA. Beda: kartu "Lanjutkan persiapan situs" menunggu wizard awal (9i); menu tidak disaring per izin; footer privasi disembunyikan di admin |
| G18 | Susun halaman | 3 kolom (bagian, pratinjau HP/Laptop, ubah bagian), Batalkan, Riwayat versi, Terbitkan, mode Sederhana | **Selesai (9i)**: editor `admin/halaman/[id]` 3 kolom (daftar bagian dengan ▲▼ dan tambah, pratinjau HP/Laptop dengan garis kuning di bagian terpilih, panel "Ubah"), Batalkan, Simpan draf, Terbitkan. Beda: hanya untuk halaman tambahan (Beranda tetap lewat Siapkan Minggu), tanpa riwayat versi, tanpa simpan otomatis (disimpan saat klik; memilih bagian ikut menyimpan), tanpa foto utama (9j), tanpa mode Sederhana/Lengkap |
| G19 | Pilih warna (wizard awal) | "Persiapan situs, langkah 2 dari 5", 6 preset, pratinjau, pemilih ukuran huruf, ambil dari logo | **Selesai (9i)**: `/admin/persiapan` 5 langkah (nama · warna · jadwal ibadah · alamat dan kontak · persembahan), langkah warna persis artboard (6 kartu, pratinjau berganti tanpa JavaScript, ukuran huruf bawaan jemaat `churches.text_scale`); kemajuan `churches.setup_step` + kartu dasbor. Beda: logo dan "Ambil dari logo" menunggu 9j; QRIS/rekening hanya ditautkan (maker-checker) |
| G20 | Foto | Slot foto di Pertama kali, Keuangan, Editor | **Selesai (9j, D-67, D-68)**: penyimpanan + logo (G5, G19) + blok Foto di editor halaman (Foto di atas/samping/penuh, "Ganti foto", teks alternatif wajib). Slot foto Pertama kali (D-67) dan Keuangan (D-68) selesai: G20 tuntas |

**Status Fase 9:** 9a, 9a2, 9b, 9c, 9d, 9e, 9f, 9g, 9h, 9i, 9j dan 9k selesai (audit akhir 9k: setiap layar dibanding artboardnya saat fasenya dikerjakan; G20 tuntas lewat D-67 dan D-68). Ukuran huruf kanvas dipakai lewat token `text-px13…px30` (= N/18 rem, ikut pilihan Aa); jarak ditulis `rem` arbitrer (N/18) supaya pada akar 18px sama persis dengan kanvas. Nilai preset di `src/lib/theme/presets.ts` kini sama dengan kanvas (halaman-halaman v2 untuk Laut, v1 untuk Pelita; preset lain dari artboard Pilih warna dengan turunan yang lolos AA). Token ekstra di luar 8 token lama: `muted`, `soft`/`onSoft`, `line`, `onAccent`, `boardMuted`/`boardSoft`/`boardPanel`/`boardTile`. Font: Plus Jakarta Sans, Barlow Condensed (angka papan, kelas `.num`/`.board-figure`), Literata (judul warta), di-host sendiri lewat `next/font`. Ukuran huruf jemaat: Normal 16px, Besar 18px (bawaan), Sangat besar 22px.
