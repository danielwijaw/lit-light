# Landing page promo — Lit Light

> Pemilik topik: halaman promo produk (bukan situs gereja): tujuan, audiens & persona, riset, susunan halaman, salin (copy), SEO, kinerja, mekanisme penukar `LANDING_ONLY`, fase kerja.
> **Status (20 Des 2026): L0–L2 selesai, L3 sebagian (Lighthouse belum diukur), L4 di tangan owner** (keputusan = D-83 di `progress.md` §1; v2 "Warta" menggantikan v1). Dokumen ini memuat rencana dan alasannya; §12a mencatat apa yang berbeda dari rencana. Belum dikerjakan: video, uji perangkat nyata, Lighthouse terukur.
> Tidak mengulang isi: fitur → `spec.md`, token/gaya visual → `design.md`, privasi/keamanan → `security.md`, pasang → `install.md`.

## 1. Tujuan & ruang lingkup

- **Satu halaman** (`/`) untuk **mempromosikan Lit Light kepada orang yang akan memasangnya**: pendeta/majelis (pemutus), sekretariat (operator), pemuda multimedia (pemasang), bendahara, dan kontributor open source. Bukan situs sebuah gereja, bukan beranda "Minggu Ini" (itu produknya).
- Berlaku untuk **desktop dan HP** (mobile-first: 84,31% pengguna internet Indonesia memakai smartphone, APJII 2026; tetapi pemutus/penilai sering membuka dari laptop, jadi desktop harus sama matangnya).
- **Penukar lewat env** (§9): `LANDING_ONLY=true` → situs hanya menampilkan landing page ini; `false` (default) → aplikasi gereja seperti sekarang. Satu repo, satu kode, dua wajah.
- **Tujuan terukur (v1):** (1) pengunjung paham "isi sekali → situs, warta, WA, slide" dalam ≤10 detik; (2) ≥1 aksi di antara: buka demo, buka GitHub, kirim ke pendeta lewat WA, hubungi untuk jadi gereja pilot; (3) skor Lighthouse ≥95 (Performance/Accessibility/SEO/Best Practices) di HP.
- **Bukan:** pemasaran agresif, hitung mundur, testimoni palsu, atau klaim yang belum terbukti (lihat §11).

## 2. Hasil riset (live, 20 Des 2026)

Kepercayaan: **[T]** tinggi = sumber primer/resmi; **[S]** sedang = beberapa sumber sejalan; **[R]** rendah = blog vendor atau turunan, perlu verifikasi sebelum dikutip di halaman.

### 2.1 Pasar & perilaku (Indonesia)
- Pengguna internet 2026: **235,26 juta (81,72%)**, **84,31% lewat smartphone**; Gen Z penetrasi 89,02% (APJII 2026, lewat [Selular.ID](https://selular.id/2026/06/bukan-gen-z-yang-lebih-sering-gunakan-internet-di-indonesia/) dan [MetroTV](https://www.metrotvnews.com/read/kqYCdR56-survei-apjii-gen-z-paling-banyak-mengakses-ai)) **[S]**. Implikasi: HP dulu, tapi bukan HP saja.
- WhatsApp dipakai 84,7%–92% Gen Z (Diginex 2025, Jakpat Des 2025, IDN Research 2024; [GoodStats](https://data.goodstats.id/statistic/whatsapp-jadi-aplikasi-messenger-terpopuler-di-kalangan-gen-z-77d7a)) **[S]**, metodologi beda-beda. Implikasi: CTA berbasis WhatsApp (kirim ke pendeta, hubungi pilot) lebih natural daripada formulir email.
- TikTok = media sosial favorit Gen Z 2026 ([GoodStats](https://data.goodstats.id/statistic/tiktok-jadi-media-sosial-favorit-gen-z-2026-KkDYK)) **[S]**. Implikasi: kartu bagikan (OG) dan video demo vertikal pendek lebih berguna daripada artikel panjang.
- **Tidak ditemukan** angka nasional jumlah gereja kecil, jumlah pendeta, atau survei kesiapan digital gereja (hanya studi kasus lokal: data jemaat tidak sesuai kondisi nyata, SDM belum siap digital; mis. GPID Palu). **Jangan menulis statistik "X ribu gereja"** tanpa sumber BPS/Kemenag/PGI; sumber yang ada hanya cukup untuk cerita masalah, bukan angka.

### 2.2 Lanskap pesaing
- Luar negeri (Planning Center ±US$14–15 per modul, Tithe.ly ChMS mulai ±US$72/bln + US$149 setup, biaya kartu 2,15–2,9% + US$0,30, Subsplash/Pushpay "hubungi kami"): semuanya berbahasa Inggris, berorientasi kartu kredit dan pasar AS ([Pushpay blog](https://pushpay.com/blog/best-church-management-software-for-2026/), [Givebutter](https://givebutter.com/blog/church-software), [Planning Center](https://planningcenter.com/compare-planning-center-vs-subsplash)) **[R]** (angka dari blog vendor dan situs perbandingan; verifikasi sebelum dipakai).
- Indonesia: aplikasi per denominasi (**GKMI One**, gratis; **iGreja**, Katolik), formulir Jotform, dan banyak sistem skripsi/jurnal yang tidak terawat ([App Store GKMI One](https://apps.apple.com/vg/app/gkmi-one/id1671430696), [Jotform](https://www.jotform.com/id/app-templates/aplikasi-donasi-gereja)) **[S]**. Tidak ada produk open source lintas denominasi yang menonjol di hasil pencarian.
- **Celah posisi (usulan pesan):** *gratis, open source, berbahasa Indonesia, WhatsApp/QRIS-first, tanpa NIK, bisa dipakai sekretariat usia 50+, dan satu input menghasilkan situs + warta + WA + slide.* Tidak ada pesaing yang diriset yang menjual "isi sekali" (USP `spec.md` §1).
- Pesan pembeda yang harus **jujur**: tidak ada payment gateway (bukan mesin donasi), tanpa jualan, tanpa langganan.

### 2.3 Apa yang dicari orang di situs gereja (dan karena itu jadi bahan demo)
Panduan praktisi sejalan ([Breeze](https://www.breezechms.com/blog/what-most-guests-look-for-on-your-church-website), [ChurchTrac](https://www.churchtrac.com/blog/the-perfect-church-plan-your-visit-page), [Lifeway](https://research.lifeway.com/?p=97287)) **[S]**: jam ibadah dan alamat di atas lipatan; durasi, pakaian, parkir; info anak dan keamanan; alur ibadah dijelaskan; info usang merusak kepercayaan. Ini sudah ada di Lit Light ("Pertama kali datang?", Minggu Ini) → **landing menampilkannya sebagai bukti**, bukan menjanjikannya.

### 2.4 Praktik landing page (umum, vendor)
Satu penawaran/CTA utama diulang 3× (hero, tengah, penutup), tanpa navigasi yang mengalihkan, testimoni spesifik di tengah halaman, formulir sependek mungkin, cepat di HP ([Clutch](https://clutch.co/resources/landing-page-best-practices), [Lovable](https://lovable.dev/en/guides/landing-page-best-practices-convert), [HubSpot](https://blog.hubspot.com/marketing/landing-page-best-practices)) **[R]**. Angka lonjakan konversi dari vendor **tidak dipakai**. Tidak ditemukan riset khusus landing proyek open source; pola (GitHub, lisensi, demo hidup) berasal dari praktik umum, bukan sumber di atas.

### 2.5 Teknis & SEO
- Core Web Vitals 2026 tidak berubah: **LCP ≤2,5 dtk, INP ≤200 ms, CLS ≤0,1** pada persentil ke-75 data lapangan ([web.dev](https://web.dev/articles/defining-core-web-vitals-thresholds)) **[T]**.
- **Tidak ditemukan** data volume pencarian untuk kata kunci Indonesia, dan sumber tentang JSON-LD/Open Graph. Daftar kata kunci di §8 adalah **hipotesis** yang wajib divalidasi di Google Keyword Planner/Search Console (owner) sebelum dijadikan judul. Catatan dari pengetahuan umum (belum diverifikasi di sesi ini): rich result FAQ Google dibatasi sejak 2023, jadi skema `FAQPage` bernilai kecil; tetap tulis FAQ untuk pembaca dan mesin jawab AI.

### 2.6 Riset putaran 2 (desain, 20 Des 2026): kenapa v1 gagal

Sebagian bersumber (laporan vendor/komunitas, bukan studi independen), sebagian kesimpulan kami.
- **Tanda "AI slop" 2026:** gradien ungu/indigo, kartu fitur seragam, ikon dalam kotak bulat, urutan bagian baku, animasi masuk yang sama di tiap bagian, copy "seamless/powerful", testimoni palsu, dan juga "pilihan aman" krem + terakota + serif. Penawarnya: mulai dari benda khas produk, tulis arah desain (4–6 warna beserta peran, huruf, satu ide tata letak, satu detail khas) sebelum kode, dan tanyakan "apakah ini bisa dipakai di halaman serupa mana pun?".
- **Situs gereja (tren 2025–26):** HP dulu, navigasi ≤5 butir, satu langkah berikutnya per halaman, foto otentik, "rencanakan kunjungan", dua huruf dan satu warna utama. Klaim ">75% kunjungan dari HP" tidak bersumber.
- **Kepercayaan:** jemaat percaya gereja (81%) dan pendeta (76%); non-jemaat jauh lebih rendah (30%/35%) dan kebanyakan *tidak peduli*, bukan memusuhi, jadi hambatan harus rendah; yang menang adalah kejelasan dan orang nyata, bukan polesan. Barna 2025–26: Gen Z/Milenial kini paling rutin ke gereja; tidak ada data tentang apa yang mereka mau dari kehadiran digital gereja (jangan mengarang).
- **SEO/GEO:** Core Web Vitals tetap (LCP ≤2,5 dtk, INP ≤200 ms, CLS ≤0,1). Laporan sekunder: data terstruktur dan `llms.txt` tidak diperlukan untuk ringkasan AI, JSON-LD belum terbukti menaikkan kutipan; kutipan LLM condong dari 30% awal halaman. Maka: jawaban di depan, tanya jawab terlihat (bukan akordeon), JSON-LD tetap sebagai pelengkap murah.
- **Tidak ditemukan:** data desain situs gereja Indonesia dan volume kata kunci. Tetap hipotesis (§12 no. 12).

## 3. Audiens & persona

Satu insight kunci: **orang yang menemukan halaman ini jarang orang yang memutuskan.** Biasanya *pemuda multimedia / relawan IT* menemukan lewat Google/TikTok/GitHub, lalu harus **meyakinkan pendeta dan majelis**. Maka halaman melayani dua tugas: *meyakinkan penemu* dan *memudahkan penemu meyakinkan pemutus* (tombol "Kirim ke Pendeta" lewat WhatsApp, §5 bagian 10).

| Persona | Mau/cemas | Yang harus mereka temukan di halaman | Bagian |
|---|---|---|---|
| **Pendeta/Gembala** (pemutus) | Merawat jemaat; takut dicap "jualan", takut data jemaat bocor, tidak mau repot teknis | "Tidak ada penagihan, persembahan tidak ditonjolkan"; antrean tamu & permohonan doa; data aman & tanpa NIK; bahasa tenang, bukan jargon | 3, 4, 6 |
| **Sekretaris/operator 50+** | Takut salah, takut rumit | "Isi sekali per minggu, 6 langkah, pratinjau HP", bahasa sehari-hari; video/gif wizard | 3, 5 |
| **Pemuda multimedia / relawan IT** (penemu & pemasang) | Cepat, hasil bagus, tidak berat; bukti ini serius | Demo hidup, GitHub, MIT, tes, cara pasang ±30 menit, kartu ayat & story 9:16, mode tayang | 2, 5, 8 |
| **Bendahara** | Aman, tidak dituduh | Maker-checker QRIS/rekening, ringkasan publik baru tampil setelah bendahara menerbitkannya, audit log | 5, 6 |
| **Majelis/sinode** | Satu standar banyak jemaat, laporan | Multi cabang, laporan gabungan, peran per cabang | 5 |
| **Kontributor OSS** | Mudah dipelajari | Lisensi MIT, `CONTRIBUTING.md`, tes ≥90%, vibe-coding friendly | 5, 8 |
| **Jemaat yang jarang datang / "domba tersesat"** (tidak ke halaman ini, tapi ke *hasil*-nya) | Malu, takut dihakimi, tidak mau diwajibkan login atau memberi | Ditunjukkan lewat bagian "Yang jemaat lihat": halaman *Pertama kali datang?*, kartu tamu tanpa akun, jam ibadah dalam 15 dtk, tanpa tekanan, minta didoakan privat | 4 |
| **Anak muda / Gen Z / anak gaul** (juga tidak ke halaman ini, atau mereka-lah penemunya) | Autentik, bisa dibagikan, ingin terlibat | Kartu ayat 9:16 & story warta, Bagikan WA, kartu OG; nada santai-sopan; bukan "aplikasi kuno" | 4 |
| **Orang tua dengan anak** | Anak aman, ada kelas | Terlihat di mockup "Pertama kali" (info anak) | 4 |
| **Skeptis ("sudah ada WA & Canva")** | Buat apa lagi? | Bagian masalah: 4 tempat mengetik ulang, sering tidak sinkron; Lit Light *melengkapi*, tidak melarang WA | 3 |

Nada: hangat, sopan, tidak menggurui; tidak ada emoji dekoratif, tidak ada "ayo sekarang juga". Ayat dipakai **sekali**, kecil (identitas "garam dan terang"), bukan senjata pemasaran. Dukacita/persembahan tidak dijadikan bahan promo.

## 4. Pesan inti [USULAN]

- **Janji (H1):** *Isi sekali tiap minggu. Situs, warta, pesan WhatsApp, dan slide gereja langsung jadi.*
- **Sub-judul:** *Lit Light — aplikasi gereja open source yang gratis, berbahasa Indonesia, dan cukup mudah untuk dipakai pengurus segala usia.*
- **Tiga pilar:** (1) Satu kali isi, empat keluaran. (2) Hangat untuk tamu, aman untuk jemaat. (3) Gratis, milik gereja sendiri (MIT).
- **Tagline merek** sudah ada: *Pelita kecil untuk gereja kecil.*
- Alternatif H1 bila owner mau lebih emosional: *"Pengurus sudah cukup sibuk. Biar warta mengerjakan dirinya sendiri."* (dites kualitatif ke 2–3 sekretaris, `progress.md` §3 no. 4.)

## 5. Arah desain "Warta" (v2, menggantikan v1)

**Kenapa v1 dibuang (umpan balik owner 20 Des: "AI slop, tidak menarik untuk gereja").** v1 memenuhi hampir semua tanda desain generik 2026: krem + cokelat + serif sebagai "pilihan aman", chip kapsul, daftar ✓, kartu bernomor 01/02/03, `rounded-2xl` di mana-mana, kartu fitur sama besar, urutan bagian baku (hero → logo → fitur → harga → FAQ akordeon), dan tiruan HP buatan CSS. Padahal `design.md` §1 sudah menyebut krem+serif+cokelat hanya sah sebagai preset, bukan identitas.

**Titik tolak:** benda khas produk ini: **warta jemaat cetak** dan **papan nomor lagu** (angka plastik di papan gelap). Halaman ditata seperti lembar warta, bukan seperti situs SaaS.

- **Warna (peran):** tema Laut yang sudah ada di aplikasi (`data-theme="laut"`): kertas putih-kebiruan, tinta biru-gelap, papan biru-laut `board`, aksen emas `accent`; merah cap karet `#b3261e` hanya untuk stempel status. Tanpa gradien.
- **Huruf:** Plus Jakarta Sans (UI dan judul), Literata (hanya paragraf cerita), Barlow Condensed (angka papan dan stempel). Tidak ada font baru.
- **Satu ide tata letak:** kepala warta bergaris ganda; judul rata kiri raksasa; **tangkapan layar nyata** menimpa garis; tabel isi (daftar bergaris, bukan kartu) untuk peran, tata tertib, tiga jalur mulai, dan tanya jawab (terlihat penuh, tanpa akordeon).
- **Satu detail khas:** stempel miring "PRA-RILIS" (status jujur) dan 404 berupa papan "404" angka plastik.
- **Aturan:** satu CTA (*Lihat demo*); tanpa kartu di hero; tanpa gerak berlebih (nol JS klien, nol animasi baru); semua gambar tangkapan nyata dari mode demo, bukan tiruan.

| # | Bagian | Isi |
|---|---|---|
| 0 | Kepala warta | Logo, "Warta untuk pengurus gereja kecil · Edisi pra-rilis · 20 Desember 2026", GitHub, *Lihat demo* |
| 1 | Hero | H1 "Isi sekali tiap minggu. Situs, warta, WhatsApp, dan slide gereja langsung jadi." + HP berisi beranda nyata + stempel Pra-rilis |
| 2 | Satu papan, empat keluaran | Papan gelap: situs, warta, teks WA, slide, masing-masing tangkapan nyata |
| 3 | Cerita | Bu Ratna (tokoh rekaan, diberi label; bukan testimoni) mengetik hal yang sama empat kali, lalu satu kali |
| 4 | Tamu | "Tamu tidak perlu mengenal siapa pun": Pertama kali datang + kartu ayat 9:16; tanpa akun, tanpa tekanan |
| 5 | Peran | Sekretaris, pendeta, bendahara, pemuda multimedia, majelis, kontributor (daftar) + layar admin nyata |
| 6 | Tata tertib | Janji keamanan bergaya papan + catatan jujur apa yang belum diuji |
| 7 | Gratis | "Tidak ada kotak persembahan di halaman ini"; Trakteer sekunder |
| 8 | Mulai | Demo / pasang sendiri / jadi gereja pilot, baris bergaris |
| 9 | Tanya jawab | 9 pertanyaan, dua kolom, terlihat langsung |
| 10 | Penutup + kolofon | Matius 5:14 (TB © LAI), *Kirim ke Pendeta* lewat `wa.me` tanpa nomor, status kolofon |

**Pemeta persona:** pendeta (percaya, tanpa jualan keras) → 3, 4, 6; sekretaris 50+ (takut salah) → 3, 5; pemuda multimedia (yang meyakinkan pendeta) → 2, 5, tombol Kirim ke Pendeta; bendahara (dua kunci) → 5, 6; majelis/sinode → 5; domba tersesat dan Gen Z → 4 (tanpa login, kartu ayat); PM → kolofon dan catatan "belum diuji"; kontributor → 5, 8; SEO/pemasaran → H1, tanya jawab terlihat, JSON-LD.

## 6. Aset visual

- **Tangkapan layar nyata** dari mode demo (gereja fiktif), dibuat ulang otomatis: `node scripts/landing-shots.ts http://localhost:3100` (server mode aplikasi dengan `LANDING_ONLY=false USE_MOCK_DATA=true`) → `public/landing/*.webp` (Playwright + sharp). Dipakai lewat `next/image` dengan ukuran tetap. Jalankan ulang bila UI berubah.
- Tidak ada foto stok, wajah, atau ilustrasi pustaka. Kartu OG 1200×630: papan biru + "Isi sekali tiap minggu." + empat keluaran.

## 7. Keluaran halaman: SEO, kinerja, aksesibilitas

**SEO (target satu halaman + dukungan):**
- `<title>` ≤60 huruf: *Lit Light — Aplikasi Gereja Gratis dan Open Source untuk Gereja Kecil* (teks persis di `src/app/landing/page.tsx`; ≤80 huruf). Deskripsi ≤155: janji + "gratis, MIT, bahasa Indonesia".
- Satu `h1`; hierarki heading logis; tautan internal berjangkar (`#cara-kerja`, dst.); `lang="id"`; canonical ke URL produksi; `og:*` + `twitter:card=summary_large_image`.
- JSON-LD `SoftwareApplication` (`applicationCategory: BusinessApplication`, `offers.price: 0`, `license`, `inLanguage: id`) dan `Organization`/`WebSite`. FAQPage opsional, bernilai kecil (§2.5).
- `sitemap.xml` + `robots.txt` (`src/app/{robots,sitemap}.ts`, sadar-mode). Mode landing: izinkan semua + sitemap berisi beranda. Mode aplikasi: robots menutup `/admin`, `/api/`, `/saya`, `/tautan`, `/ajukan/status` (perilaku baru untuk semua deployment gereja) dan sitemap kosong karena alamat situs gereja tak ditebak. Ikon dan manifest sudah ada.
- Konten khas ID: "aplikasi gereja gratis", "website gereja gratis", "warta jemaat digital", "jadwal pelayanan gereja", "kartu tamu gereja", "sistem informasi gereja open source" — **hipotesis, validasi volume dulu** (§2.5). Hindari menjejalkan kata kunci; tulis untuk manusia.
- Indeks: mode landing = `index, follow`. Mode aplikasi: `/landing` **404** supaya tidak ada dua halaman beranda yang bersaing.

**Kinerja (anggaran):** LCP ≤2,0 dtk di 4G HP kelas menengah; INP ≤200 ms; CLS ≤0,05; nol JS klien (halaman = Server Component statis; dijaga tes "tanpa JS klien"); gambar `next/image` WebP/AVIF dengan `width/height`, hero `priority`, sisanya lazy; font sudah self-host (`next/font`); tanpa pustaka animasi, tanpa skrip pihak ketiga.

**Aksesibilitas:** WCAG 2.2 AA, tes axe di e2e (pola yang sudah ada), `prefers-reduced-motion` dihormati, huruf dasar 18px.

**Privasi:** halaman tidak mengumpulkan data; tidak ada cookie, tidak ada analitik pihak ketiga (§12 no. 9). Tombol "Kirim ke Pendeta" hanya membuka `wa.me` dengan teks tetap.

## 8. Konten per bagian — arah copy (contoh, belum final)

- Masalah: *"Pak Sekretaris mengetik jadwal minggu ini empat kali: di website, di PDF warta, di grup WhatsApp, lalu di slide. Hasilnya sering beda."*
- Cara kerja: *"Isi sekali. Tema, ayat, lagu, petugas, pengumuman. Kami menyusun sisanya."*
- Tamu: *"Senang sekali Bapak/Ibu mau datang."* → tunjukkan halaman nyata, bukan janji.
- Aman: *"Tidak ada NIK. Tidak ada akun untuk jemaat. Nama baru tampil bila yang bersangkutan setuju."*
- Gratis: *"Tidak ada paket berbayar. Kodenya milik semua; datanya milik gerejamu."*
- Kata yang dihindari: *revolusioner, platform, ekosistem, digitalisasi total, solusi terbaik, jangan lewatkan, sekarang juga.* Pakai: *warta, jemaat, pengurus, sekretariat, tamu, pelayanan*.

## 9. Mekanisme penukar (arsitektur; realisasi di §12a)

**Perilaku:** `LANDING_ONLY=true` → `/` menampilkan landing; semua rute aplikasi (`/admin`, `/warta`, `/api/*`, dst.) **404**; kecuali aset (`/_next/*`, ikon, manifest, `robots`, `sitemap`, `opengraph-image`). `false`/tidak diisi → aplikasi persis seperti sekarang dan `/landing` 404.

**Temuan di kode yang memengaruhi desain:**
1. `src/app/layout.tsx` memanggil `getChurchTheme()`, `getChurchTextScale()`, `getSiteChrome()` (data gereja, bisa ke DB) dan memasang `PublicFooter`, `NavProgress`, `RegisterServiceWorker`. Mode landing di server **tanpa database** harus tetap hidup → layout harus **cabang** (`isLandingOnly()` → kerangka minimal tanpa data gereja, tanpa SW, tanpa footer gereja, tanpa bingkai `.site-frame`).
2. `src/lib/env.ts` mewajibkan `BETTER_AUTH_SECRET` dan (bila bukan mock) `DATABASE_URL`. Realisasi: `LANDING_ONLY` sengaja tidak masuk skema zod dan `getEnv` tidak dipanggil di jalur landing, jadi saat jalan tak butuh secret/DB; tetapi `next build` tetap meng-prerender rute aplikasi sehingga `BETTER_AUTH_SECRET` (placeholder) perlu ada saat build. `NEXT_PUBLIC_APP_URL` dipakai untuk canonical, OG, dan sitemap.
3. (Dulu) `src/proxy.ts` hanya mencocokkan `/admin/*`; kini mencocokkan semua jalur kecuali `_next/` dan daftar berkas statis eksplisit, dan jalur didekode dulu (`/%61dmin` = `/admin`).
4. Service worker (`public/sw.js`) sudah terdaftar di aplikasi; di domain landing **tidak boleh** terdaftar (tidak ada cache halaman gereja di domain promo). Bila domain landing pernah menjalankan mode aplikasi, SW lama bisa tertinggal → dibatalkan: domain promo baru tidak punya SW lama, dan `sw.js` tidak didaftarkan di mode landing.
5. Cron `/api/cron/harian` dan `vercel.json` ikut mati di mode landing (404), jadi **deployment landing tidak boleh memasang cron**; catat di `install.md`.
6. Slug `landing` harus masuk daftar slug cadangan halaman tambahan (seperti `offline`, `pengumuman`).

**Opsi implementasi:**

| Opsi | Cara | Plus | Minus |
|---|---|---|---|
| **A (rekomendasi): proxy + rute internal `/landing`** | Satu file `src/app/landing/page.tsx`. `proxy.ts` diperluas: bila `LANDING_ONLY` → `rewrite('/' → '/landing')`, selain itu `rewrite → /404` (kecuali aset); bila tidak → `/landing` rewrite ke 404. Logika murni di `src/lib/landing/mode.ts` (`isLandingOnly`, `resolveLandingRoute(path)`) | Ubah env cukup restart/deploy ulang, bisa dites unit murni + satu server e2e, tanpa memindahkan folder | Proxy kini mencocokkan hampir semua jalur (ongkos kecil); perlu penjaga agar jalur `/admin` tetap mendapat CSP bernonce yang sekarang |
| B: `next.config` `rewrites`/`redirects` kondisional | Env dibaca saat build | Nol ongkos runtime | Perlu build terpisah per mode; e2e dua mode = dua build; tidak bisa mem-404-kan semua jalur secara bersih |
| C: route group `(landing)` + `(app)` dengan dua root layout | Idiom Next, layout bersih | Pemisahan terbersih | Memindahkan ±25 folder rute + semua tes/impor; diff raksasa untuk satu halaman (melanggar "perubahan sekecil mungkin") |

Rekomendasi **A**: perubahan terkecil, bisa dites. Tes baru: unit (`landing.ts`, env), proxy (semua kombinasi jalur × flag), render halaman, **e2e dengan `webServer` kedua** di Playwright (`LANDING_ONLY=true`, port lain: `/` tampil landing, `/admin`, `/warta`, `/api/cron/harian` = 404, a11y axe), plus tes anti-drift (slug `landing` cadangan, tidak ada skrip pihak ketiga di halaman). Cakupan ≥90% tetap.

**Penamaan env:** `LANDING_ONLY` (server-only, bukan `NEXT_PUBLIC_*`, karena bukan data publik; `z.stringbool().default(false)`). Jangan memakai `USE_MOCK_DATA` untuk ini: artinya berbeda (demo aplikasi) dan kita tetap butuh demo hidup (§12 no. 3).

**Topologi deploy yang menyertai (usulan):** tiga deployment dari repo yang sama: (1) **promo** `LANDING_ONLY=true` (domain utama); (2) **demo** `USE_MOCK_DATA=true`, `LANDING_ONLY=false` (subdomain `demo.`, data fiktif, direset tiap deploy; banner "ini demo"); (3) gereja nyata, `false` + Postgres. Demo tidak diindeks: `robots.txt` menutup seluruh situs saat `USE_MOCK_DATA=true` (`src/app/robots.ts`).

## 10. Fase kerja (tiap fase hijau `pnpm verify`, tes di perubahan yang sama)

| Fase | Isi | Selesai bila |
|---|---|---|
| **L0** ✅ | Jawab §12, finalkan copy inti & domain, putuskan demo URL | Keputusan masuk `progress.md` §1 (D-83…) |
| **L1** ✅ | Penukar: `lib/landing/mode.ts`, env, proxy, layout bercabang, `/landing` + 404 di mode app, slug cadangan, tes unit + proxy (sw-unregister dibatalkan) | Dua mode terbukti (unit + e2e proyek kedua) |
| **L2** ✅ | Konten & visual v2 "Warta": skrip tangkapan layar, 11 bagian (§5), responsif 390–1440 px | Dicek di peramban 390 px + 1440 px |
| **L3** ⏳ | SEO & kinerja: metadata, JSON-LD, OG, sitemap/robots, axe bersih ✅; Lighthouse HP ≥95 belum diukur | Skor terukur dicatat di log |
| **L4** ⏳ | Penutup: sinkron docs (`install.md` topologi, `README.md` tautan, `spec`/`design` bila perlu), checklist rilis (domain, GitHub About, social preview) | Owner push + deploy (di luar agen) |

Per `AGENTS.md` §2, agen tidak commit/push/deploy; hasil tiap fase disertai saran perintah git.

## 11. Risiko & kejujuran klaim

- **Pra-rilis:** belum ada gereja nyata, belum ada push, SW/push belum diuji di perangkat, Blob nyata belum dicoba (`progress.md` §0). Halaman **tidak boleh** memuat testimoni, jumlah pengguna, atau logo "dipercaya oleh". Gunakan label *pra-rilis* dan ajakan **gereja pilot**. Sebelum rilis v1.0 diumumkan, owner menyelesaikan penghalang di `progress.md` §0.
- **Klaim biaya:** "hosting bisa Rp0" bersandar pada Neon Free + Vercel; Vercel Hobby dibatasi untuk non-komersial dan cron harian saja, belum diverifikasi untuk gereja (`progress.md` §3 no. 7). Tulis *"bisa dimulai dengan biaya hosting sangat kecil/nol; lihat panduan"* sampai diverifikasi; jangan tulis "gratis selamanya" untuk hosting.
- **Klaim keamanan/UU PDP:** tulis apa yang dilakukan (tanpa NIK, persetujuan, audit), bukan "patuh UU PDP/bersertifikat". Konsultasikan ke `security.md` §7 sebelum teks final.
- **Klaim pesaing:** tidak menyebut nama pesaing bernada merendahkan; perbandingan hanya per jenis (bayar vs gratis, bahasa) bila perlu, dan angka harga tidak dipasang (cepat usang, sumber blog vendor).
- **Teks Alkitab:** kutip Matius 5:14–16 pendek dengan atribusi TB © LAI seperti README; periksa izin sebelum menambah ayat lain.
- **Duplikasi dengan README:** halaman ini bukan salinan README; README tetap sumber untuk pengembang.
- **Demo yang rusak = promo yang rusak:** demo di mode mock memiliki known issue (data buatan demo tak muncul di rute lain, `progress.md` §4); skrip demo (alur yang dipamerkan) harus dicek e2e agar hanya memamerkan yang berjalan.
- **Satu orang:** pemilik tunggal; tidak ada tim konten. Hindari bagian yang butuh pembaruan mingguan (blog, changelog langsung).

## 12. Pertanyaan untuk owner (dengan rekomendasi)

| # | Pertanyaan | Rekomendasi | Mengubah apa |
|---|---|---|---|
| 1 | ✅ **Env mana?** Saya mengira env baru `LANDING_ONLY` (true = hanya landing, false = aplikasi). Atau maksudmu memakai env yang sudah ada? | Env baru `LANDING_ONLY`; jangan `USE_MOCK_DATA` (itu mode demo aplikasi) | §9, env.ts |
| 2 | ✅ 404 (D-83). Di mode landing, rute lain: **404** atau **dialihkan ke `/`**? | 404 (bersih untuk SEO, tidak membuka `/admin` sama sekali) | proxy |
| 3 | ✅ Demo hidup: `https://lit-light-demo.vercel.app` (`DEMO_URL`). Tombol utama "Lihat demo" butuh **demo hidup**. Sudah ada atau mau saya rencanakan deployment kedua (`USE_MOCK_DATA=true`, subdomain `demo.`)? | Deployment demo terpisah + banner demo + `noindex` | CTA, install.md |
| 4 | ✅ Domain landing `https://lit-light.vercel.app`; GitHub `danielwijaw/lit-light`; nama tetap "Lit Light" (D-83). **Domain/URL**: domain promo, URL GitHub publik, dan nama final (progress §3 no. 1: "Lit Light" atau "Lit Light · Pelita")? | Tetap "Lit Light" + tagline "Pelita kecil untuk gereja kecil" | metadata, OG |
| 5 | ✅ Indonesia (D-83). **Bahasa**: Indonesia saja di v1? | Ya; Inggris menyusul bila ada kontributor luar negeri (hindari 2× konten) | konten |
| 6 | ✅ **Prioritas audiens**: pengurus gereja (pendeta/sekretaris) utama, pemuda/relawan sebagai penemu (tombol "Kirim ke Pendeta")? | Setuju; CTA primer *Lihat demo*, sekunder GitHub | §3, §5 |
| 7 | ✅ Tanpa nomor WA: kontak = GitHub + daniel.directory (D-83). **Kontak & gereja pilot**: boleh memasang nomor WhatsApp pribadi/pengelola di halaman (untuk "Minta ditemani / jadi pilot")? Atau lewat GitHub Issues saja? | WhatsApp khusus proyek (bukan pribadi) + Issues; tanpa formulir | bagian 9, PDP |
| 8 | ✅ Tangkapan layar otomatis ya; video ditunda. **Aset**: setuju tangkapan layar otomatis dari mode demo (gereja fiktif) dan video ≤30 dtk di fase akhir? | Setuju | §6 |
| 9 | ✅ Tanpa pelacak (D-83). **Analitik**: tanpa pelacak sama sekali (ukur lewat bintang GitHub, kunjungan demo, tangkapan log server) atau analitik tanpa cookie (Plausible/Umami; dependensi/layanan baru, catat di `security.md`)? | Tanpa analitik dulu (selaras janji "tanpa pelacak") | privasi |
| 10 | ✅ **Trakteer/dukungan**: hanya di bagian Gratis dan footer, tanpa tombol mengambang? | Ya | design §1 "tidak jualan" |
| 11 | ⏳ **Klaim biaya hosting** (§11): oke memakai kalimat hati-hati sampai Vercel Hobby diverifikasi? | Ya; verifikasi dulu sebelum rilis v1.0 | copy |
| 12 | **Kata kunci**: bersedia mengecek Google Keyword Planner/Search Console untuk 6 kata kunci §7 (saya tidak punya akses data volume)? | Ya, sebelum fase L3 | judul/H1 |

## 12a. Realisasi (apa yang benar-benar dibuat)

- **Penukar:** `src/lib/landing/mode.ts` (`isLandingOnly` dengan `trim`, `resolveLandingRoute`), `src/proxy.ts` (opsi A). Jalur didekode dulu (`/%61dmin`, `/%6Canding`; jalur rusak = 404). Matcher: semua jalur kecuali `_next/` dan **daftar berkas statis eksplisit** (`icon.svg`, `icon-192/512.png`, `apple-touch-icon.png`, `sw.js`, `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, `landing/*.webp`); sengaja bukan daftar ekstensi, supaya `/x.png` atau `/x.js` tetap 404 di mode landing. Berkas statis itu tetap dilayani di mode landing (termasuk `sw.js` dan manifest, tidak didaftarkan/dipakai halaman). Prefetch `/admin` dilewatkan di dalam fungsi.
- **`LANDING_ONLY` tidak ada di skema zod `env.ts`:** dibaca langsung; saat jalan mode landing tak memanggil `getEnv`. Wajib sama saat **build dan jalan** (layout ikut ter-prerender); `BETTER_AUTH_SECRET` placeholder tetap perlu saat **build**.
- **Layout** bercabang: mode landing = `<html data-theme="laut">` + isi, tanpa data gereja, bingkai, footer gereja, `NavProgress`, dan service worker.
- **Halaman (v2 "Warta", §5):** `src/app/landing/page.tsx` + `src/components/landing/{LandingPage,Shot,content,LandingNotFound}.tsx` (Server Component, nol JS klien, tanya jawab terlihat). Kartu OG `opengraph-image.tsx`; `robots.ts`/`sitemap.ts` sadar-mode.
- **404 mode landing:** proxy menulis ulang semua rute lain ke `/landing/tidak-ditemukan`, yang memanggil `notFound()` → status 404 sungguhan dan tampilan papan "404" dari `app/not-found.tsx` (cabang `isLandingOnly()`, tanpa menyentuh data gereja). Rute ini ada di kedua mode (di mode aplikasi dipakai untuk 404 `/landing` tanpa mencari halaman di DB).
- **Visual:** tangkapan layar nyata (§6), bukan tiruan.
- **Tautan** di satu file: `src/lib/landing/links.ts` (demo `lit-light-demo.vercel.app`, landing `lit-light.vercel.app`; kontak = GitHub + `daniel.directory`). `NEXT_PUBLIC_APP_URL` di Vercel landing harus sama dengan URL landing (canonical, OG, sitemap).
- **Tes:** unit (mode, proxy, halaman, layout, OG, robots) + `e2e/landing.spec.ts` (7 tes; server kedua port 3200, build di `.next-landing` lewat `NEXT_DIST_DIR`; 404 semua rute lain, axe WCAG 2.2 AA di 1440 dan 390 px, tanpa overflow). Belum dikerjakan: Lighthouse terukur.

## 13. Sync dengan dokumen lain

`docs/README.md` (baris pemilik topik ini, sudah ditambahkan) · `progress.md` (fase L0–L4, keputusan, log) · `install.md` (topologi tiga deployment, env `LANDING_ONLY`, tanpa cron di promo) · `security.md` (bila analitik/dependensi baru, CSP landing) · `README.md` (tautan situs promo) · `.env.example` (`LANDING_ONLY`) · `AGENTS.md` §7 (peta repo: `src/app/landing`, `src/lib/landing/mode.ts`).
