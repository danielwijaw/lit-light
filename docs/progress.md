# Progress — Lit Light

> **Mulai di sini setiap sesi.** Pemilik topik: status, tugas berikutnya, keputusan final, fase, pertanyaan terbuka, known issues, log sesi.
> Aturan update: lihat `../AGENTS.md` §1C. Log sesi maksimal 3 baris per sesi.

## 0. Resume

- **Status:** Fase 1 dimulai — **Minggu Ini** (inti) sudah jalan di mode mock & Postgres sementara: tema/palet, migrasi `weeks`, beranda publik "Papan" ter-cache, Siapkan Minggu (satu halaman) + terbit, teks WA, mode tayang (D-29). Fase 0: RBAC per cabang + audit log selesai (D-23). Sebelumnya: Fase 0 sebagian (kode Neon + Better Auth sudah ditulis dan dites dengan mock, **belum diuji ke database sungguhan**): scaffold Next 16.5.2 (Cache Components aktif), Vitest (coverage 100%, ambang 90%), Playwright (config + smoke e2e, **belum dijalankan**), Prettier, husky pre-push, env zod, header/CSP hibrid. `pnpm verify` hijau. Lingkungan: Node 26.15 (nvm), pnpm 12.29.
- **Demo:** `USE_MOCK_DATA=true` di `.env.local` (sudah) → `pnpm build && pnpm start` → `/admin`: masuk `admin@demo.litlight.test` / `demo-lit-light-2026` (ditampilkan juga di halaman masuk saat mode mock). Diuji manual di browser: salah sandi, masuk, dasbor, keluar.
- **Tugas berikutnya:** (0) Fase 2 tersisa: persetujuan dipakai memfilter data publik (butuh blok publik yang menampilkan nama/foto/ulang tahun, jadi bisa digabung dengan Fase 3–4); lalu Fase 3, jemaat lintas cabang; (1) Fase 1 hampir selesai: tersisa lagu terstruktur (kini teks bebas) dan pelengkap kecil; langkah petugas/renungan/pokok doa di wizard menyusul Fase 3–4; (2) sisa Fase 0: `src/lib/storage` (butuh §3 no. 6), job terjadwal (no. 7), wizard awal, CI hijau di GitHub, tema per gereja (`church_settings.theme`, kini preset bawaan Pelita); (3) owner bila ingin mode database: project Neon + `pnpm db:migrate`. Fase 2–8 belum dimulai.
- **Menunggu owner:** (1) setelah repo dibuat di GitHub: isi About (deskripsi "Pelita kecil untuk gereja kecil — aplikasi gereja open source untuk gereja kecil di Indonesia", topics: `church`, `gereja`, `church-management`, `nextjs`, `neon`, `pwa`, `indonesia`, `open-source`), unggah `assets/brand/social-preview.png` di Settings → Social preview, (2) pertanyaan terbuka §3 (tidak memblokir Fase 0; nomor 6–7 perlu dijawab sebelum Fase 1).

## 1. Keputusan (final kecuali owner mengubah)

| ID | Tanggal | Keputusan |
|---|---|---|
| D-01 | 2026-12-16 | **Neon hanya sebagai database** (Postgres, region `aws-ap-southeast-1`); bukan Supabase. Seluruh backend (auth, aksi, job, push) ada di aplikasi Next.js — diubah oleh D-15. |
| D-02 | 2026-12-16 | Nama: **Lit Light** (variasi boleh, harus memuat "Lit Light"). |
| D-03 | 2026-12-16 | Lisensi: **MIT** untuk kode; konten bawaan CC BY 4.0. Teks Alkitab pihak ketiga tidak dibundel. |
| D-04 | 2026-12-16 | Jemaat **tidak login**; pengurus login. Data publik jemaat hanya yang opt-in. |
| D-05 | 2026-12-16 | **Satu gereja, multi cabang**; jemaat bisa terdaftar di beberapa cabang. |
| D-06 | 2026-12-16 | Jemaat bisa mengajukan layanan (penyerahan anak, baptis, nikah, dll) tanpa login; jenis layanan dikonfigurasi per gereja. |
| D-07 | 2026-12-16 | Persembahan: halaman QRIS statis/rekening, bukan payment gateway; perubahan pakai maker-checker. |
| D-08 | 2026-12-16 | **PWA**; pengingat lewat **web push**. |
| D-09 | 2026-12-16 | Penatalayanan bisa di-setup + kalender + family tree untuk pelaporan. |
| D-10 | 2026-12-16 | Desain humanis, lembut, pasar Indonesia; palet bisa dipilih; homepage & halaman disusun sendiri dengan page builder yang bisa dipakai orang awam. |
| D-11 | 2026-12-16 | Tanpa NIK/KK/KTP. |
| D-12 | 2026-12-16 | Unit test coverage **≥90%** (lines, statements, functions, branches). |
| D-13 | 2026-12-16 | AI agent tidak pernah commit/push/merge/deploy; hanya menyarankan perintah. |
| D-14 | 2026-12-16 | *(usulan default, ubah kalau owner keberatan)* Tanpa ORM: migrasi SQL bernomor + query bertipe di `src/lib/db/*`. |
| D-15 | 2026-12-16 | Auth pengurus: **Better Auth self-managed di dalam Next.js**, tabelnya di Postgres Neon (bukan Managed Better Auth Neon, yang belum mendukung MFA). Plugin: email/magic link, Google, `twoFactor`. Neon = database saja. |
| D-16 | 2026-12-16 | **MFA sangat dianjurkan, tidak wajib** (Admin Gereja & Bendahara mendapat pengingat berkala + lencana "belum MFA"). Aksi kritis tetap butuh re-auth. |
| D-17 | 2026-12-16 | Toolchain: **pnpm 12** (stabil sejak 2026; dipasang lewat `npm i -g pnpm@latest-12` karena tag `latest` npm masih 11) dan **Node 26** (LTS sejak 28 Okt 2026) lewat nvm; `.nvmrc` = 26. |
| D-18 | 2026-12-16 | **Kinerja = fitur:** halaman publik (beranda, halaman, warta, renungan, kalender) di-cache dan di-revalidate per tag saat konten berubah; daftar jemaat cepat lewat paginasi keyset + indeks + streaming. Detail & anggaran kinerja: `spec.md` §5a. Data pribadi tidak pernah masuk cache bersama. |
| D-20 | 2026-12-16 | **CSP hibrid:** halaman publik (ter-cache) memakai CSP statis dari `next.config` dengan `'unsafe-inline'` untuk script/style, karena nonce memaksa render dinamis & menggugurkan cache (docs Next.js: CSP guide). `/admin` (dinamis, `instant = false`) memakai CSP bernonce ketat lewat `src/proxy.ts`. Pelonggaran dicatat `security.md` §8 (F-01). Opsi masa depan: SRI eksperimental untuk publik tanpa `unsafe-inline`. |
| D-21 | 2026-12-16 | **Mode mock/database lewat `USE_MOCK_DATA`** (true/false): mock = data & akun demo FIKTIF di memori (auth Better Auth memori + cookie cache, `src/lib/mock/fixtures.ts`), tanpa database — untuk demo/presentasi; false = Postgres. Semua akses data lewat seam (`src/lib/data/*`). Pengujian utama memakai unit test + mock, bukan database sungguhan. `pnpm db:seed [--with-admin]` mengisi data demo ke Postgres (admin demo jangan di DB berisi data asli). |
| D-22 | 2026-12-16 | **Mode tes:** (1) *unit + mock* (`pnpm test:unit`, cepat, tanpa DB); (2) *database sementara* (`pnpm test:db`, file `*.int.test.ts`) memakai **PGlite** = Postgres sungguhan (WASM) di memori — tanpa Docker/instalasi/jaringan, tidak menyentuh Neon. `pnpm test`/`verify` menjalankan keduanya (coverage ≥90%). Dipilih daripada `pgtemp` (CLI Rust, butuh Postgres terpasang), `pg-mem` (emulator, kurang setia), Testcontainers (butuh Docker). Dev-dependency: `@electric-sql/pglite`, `kysely` (untuk `PGliteDialect` bawaan). Tes integrasi memverifikasi migrasi, seed, query profil gereja, skema auth vs Better Auth, dan login mode database. |
| D-23 | 2026-12-17 | **RBAC & audit:** peran/izin tetap di kode (`permissions.ts`, matriks `spec.md` §2a), grant di `user_roles` (Admin Gereja lintas cabang, peran lain satu cabang). Audit log append-only, tanpa PII, penolakan otorisasi ikut tercatat. Peran: Admin Gereja, Sekretaris, Bendahara, Gembala — *usulan awal, ubah bila perlu*. Akun demo kedua (Sekretaris, satu cabang) untuk memperlihatkan pembatasan. |
| D-29 | 2026-12-17 | **Minggu Ini v1**: arah beranda **A "Papan"** dipilih owner. `weeks` menyimpan `draft` + `published` (jsonb, divalidasi zod `weekContentSchema`) — snapshot terbit tidak berubah sampai diterbitkan ulang — menggantikan `week_services`/`week_songs` di rancangan skema (YAGNI; tabel dipecah bila dibutuhkan laporan). Izin: simpan draf = `announcement.write`, terbit = `week.publish` (Admin, Sekretaris). Mode tayang publik di `/tayang` (isi terbit saja). Tema = CSS statis `[data-theme]` (CSP admin melarang style inline), dijaga tes anti-drift. |
| D-30 | 2026-12-17 | **Kartu tamu**: tanpa login, nama panggilan wajib, lainnya opsional, persetujuan wajib; WA dinormalkan ke `628…`. Anti-spam = honeypot + batas 10 kartu/menit/cabang di DB (tanpa menyimpan IP, privasi). Retensi 12 bulan lewat `purge_after`; `purgeExpiredGuests()` dipanggil job terjadwal (§3 no. 7). Isian halaman sambutan: bawaan kharismatik di kode, bisa ditimpa `church_welcome` (UI penyuntingnya menyusul bersama wizard awal). Izin `guest.manage`: Admin, Sekretaris, Gembala. |
| D-31 | 2026-12-17 | **Kalender v1**: acara = tanggal + jam lokal WIB (tanpa DST, tanpa dependensi `rrule`) dengan pengulangan `none`/`weekly` + batas ulang; .ics memakai RRULE mingguan dan waktu UTC. Belum ada: pembatalan satu kejadian (exdates/override), pengulangan bulanan, jadwal ibadah rutin otomatis di kalender, jadwal pelayan (Fase 4). Dependensi `rrule` baru dipertimbangkan bila pola kompleks dibutuhkan. |
| D-32 | 2026-12-17 | **Halaman tambahan v1**: halaman = draf longgar + snapshot terbit ketat (blok yang belum lengkap boleh disimpan tapi menahan terbit); slug unik se-gereja dan tidak boleh memakai rute sistem; teks polos (tanpa HTML/markdown); video YouTube = tautan, bukan iframe (CSP tetap ketat, tanpa pelacak); tanpa blok gambar/galeri/pelayanan sampai penyimpanan file (§3 no. 6) dan Fase 5. Izin: `page.edit` untuk draf, `page.publish` untuk terbit/batal/hapus. Menu = halaman terbit bertanda "di menu" (satu tingkat). Belum ada: riwayat versi, edit di pratinjau, drag-drop, varian blok, SEO, `/c/<cabang>`. |
| D-33 | 2026-12-17 | **Wizard Siapkan Minggu**: 5 langkah satu topik per layar, tiap langkah menyimpan ke draf (`applyStep` memvalidasi isi utuh sebelum menyimpan); terbit hanya dari pratinjau dengan `week.publish`. Petugas (Fase 4), renungan & pokok doa (Fase 3) belum jadi langkah karena datanya belum ada. Nama minggu = saran dari kalender gerejawi (Adven, Natal, Pra-Paskah, Palma, Paskah, Pentakosta, Trinitas), bukan keputusan; hanya Gregorian. |
| D-34 | 2026-12-17 | **Jemaat v1**: satu orang satu baris (`members`) + keanggotaan per cabang (`member_branches`); alamat hanya di rumah tangga; tanpa NIK/KK/KTP (kolom tidak ada). Tanggal lahir boleh sebagian (hari/bulan/tahun nullable). Daftar paginasi keyset (kursor = id, bukan data pribadi); **pencarian lewat Server Action supaya nama tidak masuk URL**. Audit hanya id. Rumah tangga hanya bisa ditautkan bila sudah punya anggota di cabang itu. Belum: persetujuan (anak ditandai catatan saja), hapus/anonimkan, import/ekspor. |
| D-35 | 2026-12-17 | **Keluarga & persetujuan v1**: graf `relationships` (`parent_of` dengan subtipe kandung/angkat/tiri/wali; `spouse_of` tak berarah, disimpan a<b) terpisah dari rumah tangga. Lingkaran ditolak (CTE rekursif). Kerabat di luar cabang **tidak tampil dan tidak bisa ditautkan** (batas data antar cabang). `consents` per tujuan (warta, ulang tahun publik, foto, kontak), satu aktif per tujuan, ditarik = riwayat tetap. **Anak (<18) wajib disetujui orang tua/wali yang tertaut di family tree**, dewasa menyetujui sendiri; diperiksa di seam data, bukan hanya UI. Belum ada: orang non-jemaat "cukup nama", persetujuan otomatis kedaluwarsa saat anak 18, dan pemakaian persetujuan sebagai filter query publik (dikerjakan bersama fitur publiknya). |
| D-36 | 2026-12-17 | **Impor/ekspor CSV**: tanpa dependensi (parser RFC 4180 sendiri; pemisah `,` `;` atau tab otomatis untuk Excel Indonesia). Kolom ekspor = kolom templat impor, sehingga hasil ekspor bisa diimpor lagi; kolom asing (termasuk `nik`) ditolak. Impor: **dua langkah** (Periksa dulu = dry run, lalu Impor), maks. 500 baris/200 KB, berkas dibaca di peramban (tidak ada unggahan ke server), duplikat (nama + tanggal lahir) dilewati bukan ditimpa, baris sama `rumah_tangga` berbagi satu rumah tangga; izin `member.write`. Ekspor memuat data pribadi: hanya `member.export` (Admin Gereja), `no-store`, tercatat di audit (hanya jumlah), sel diamankan dari injeksi rumus Excel (awalan `'`, dibuang lagi saat impor). Belum: Excel `.xlsx` langsung, impor memperbarui data yang ada, impor relasi keluarga/persetujuan. |
| D-37 | 2026-12-17 | **Hak subjek data**: izin baru `member.erase` (hanya Admin Gereja), terpisah dari `member.export`. **Anonimkan** menghapus nama, panggilan, WA, hari/bulan lahir, tanggal baptis/sidi/nikah, rumah tangga (+ alamat bila kosong), menarik semua persetujuan; **tahun lahir, jenis kelamin, status tetap** supaya statistik tidak bergeser; tidak bisa diubah lagi; kerabat melihat "Anggota anonim". **Hapus permanen** menghapus baris + hubungan + persetujuan (cascade); konfirmasi diketik `HAPUS`. Orang yang juga terdaftar di cabang lain ditolak (`multi_cabang`) sampai ada alur lintas cabang. Unduh salinan data (`/admin/jemaat/<id>/data`): data orang itu + nama kerabat, tanpa id, `no-store`, diaudit. Audit hanya id. Belum: permintaan hak data dari jemaat sendiri (tanpa login, jadi lewat pengurus), tenggat 3×24 jam/pencatatan permintaan, hapus otomatis retensi. |
| D-38 | 2026-12-17 | **Laporan dasar jemaat** dihitung di kode (`src/lib/members/report.ts`, fungsi murni) dari `listAllMembers`, tanpa tabel/migrasi baru; izin `member.read`; bulan & usia menurut WIB; jemaat anonim dan almarhum tidak masuk daftar orang. Batas bawaan tetap di kode (lansia 70+, usia sidi 12–17, anak <18), belum bisa diatur per gereja. "Anak belum dibaptis" memakai tanggal baptis (jenis layanan antar denominasi belum dibedakan). Pertumbuhan hanya lahir/baptis/sidi; pindah masuk/keluar dan tanggal meninggal belum dicatat. Laporan gabungan lintas cabang menyusul bersama jemaat lintas cabang. |
| D-39 | 2026-12-17 | **Arsip jemaat** per cabang: `member_branches.left_on` + `left_reason` (pindah/keluar/meninggal/lainnya, wajib berpasangan). Diarsipkan = hilang dari daftar aktif, pencarian, ekspor CSV, pilihan rumah tangga & tautan keluarga, laporan (kecuali pertumbuhan), dan tak bisa diubah sampai dipulihkan; data tidak dihapus (hapus tetap lewat `member.erase`). Impor CSV tetap memeriksa duplikat terhadap arsip. Alasan "meninggal" ikut menandai status meninggal; memulihkan tidak membalikkannya. Izin `member.write` (Sekretaris juga); audit `member.archived`/`member.restored` memuat id + alasan saja. Arsip hanya di satu cabang; orang di cabang lain tidak terpengaruh. Belum: pindah masuk (`pindahan`) dengan tanggal, pemindahan antar cabang satu klik. |
| D-40 | 2026-12-17 | **Pohon keluarga** = papan generasi (kakek-nenek → orang tua → saudara/diri/pasangan → anak → cucu) dari `getFamily`, tanpa migrasi; kartu bertaut ke detail, jenis hubungan (tiri/angkat/cerai…) sebagai catatan. Garis antar generasi sengaja tidak digambar: kakek-nenek dan cucu hanya tersedia sebagai himpunan, bukan per orang tua/anak, sehingga garis bisa salah. Garis menyusul bila tampilan perlu memuat tautan per orang. Izin `member.read`; kerabat di luar cabang tidak tampil. |
| D-41 | 2026-12-17 | **Lintas cabang**: `managedBranchId` untuk Admin Gereja membaca cookie `ll_cabang` (httpOnly, path /admin, hanya id cabang; nilai yang bukan cabang nyata diabaikan → cabang utama) yang diset `selectBranchAction`; berlaku untuk semua layar pengurus. Peran per cabang tidak terpengaruh. Di detail jemaat Admin Gereja melihat keanggotaan semua cabang, bisa **mendaftarkan juga** (status dipilih; baris yang pernah diarsipkan diaktifkan lagi) atau **memindahkan** (arsip `pindah` di asal + `pindahan` aktif di tujuan, cabang utama ikut, satu pernyataan atomik). Butuh `member.write` di KEDUA cabang. Satu orang satu data: ubah/anonimkan/hapus berlaku di semua cabang (penolakan `multi_cabang` di D-37 dihapus). Laporan gabungan `?cabang=semua` (hanya Admin Gereja): tiap orang sekali, keanggotaan aktif didahulukan; pindah antar cabang tidak dihitung sebagai keluar. Audit `member.joined_branch`/`member.transferred` memuat id + id cabang tujuan. Catatan mock: data contoh dibuat per cabang, jadi nama yang sama bisa muncul dua kali di demo. Belum: izin lintas cabang untuk peran non-admin, persetujuan penerima sebelum pindah. |
| D-19 | 2026-12-16 | *(usulan default)* Karena Neon hanya DB: **file/gambar** lewat `src/lib/storage` (antarmuka S3-compatible; kandidat Cloudflare R2 atau Vercel Blob), **job terjadwal** lewat Vercel Cron/Schedules atau penjadwal luar yang memanggil endpoint ber-secret. Pilihan final di Fase 0 (§3 no. 6–7). |
| D-24 | 2026-12-17 | **USP & modul inti "Minggu Ini"**: sekretariat mengisi sekali per minggu (wizard "Siapkan Minggu") → beranda "Minggu Ini", warta, teks WA, mode tayang proyektor (`spec.md` §1, §4.0). Identitas visual: metafora papan warta (`design.md` §1). |
| D-25 | 2026-12-17 | **Keuangan & persembahan**: halaman transparansi dulu (ringkasan dari modul keuangan), cara memberi belakangan; visibilitas default **publik** (bisa tautan khusus/sembunyi); tidak pernah di beranda, blok halaman, atau push (`spec.md` §4.7). |
| D-26 | 2026-12-17 | **Page builder dipersempit**: beranda = template Minggu Ini; builder v1 hanya untuk halaman tambahan (blok inti, template, draf/terbit). Editor lengkap (edit di pratinjau, riwayat versi, mode Lengkap) ke fase belakang. |
| D-27 | 2026-12-17 | **Fitur P1 baru**: lagu minggu ini (tanpa lirik), Pertama kali datang + kartu tamu + antrean tindak lanjut, minta didoakan (privat), ikut dari rumah (tautan live + ringkasan khotbah), bagikan ke WA + kartu ayat 9:16, ukuran huruf + Dengarkan, kabar sukacita/dukacita. P2 & yang sengaja tidak dibuat: `spec.md` §4.16. Template denominasi pertama: **kharismatik/Pentakosta**. |
| D-28 | 2026-12-17 | **Keberlanjutan**: kode MIT, gratis; dukungan hanya donasi sukarela via Trakteer pemilik (README). Tidak ada layanan berbayar/kemitraan komersial dari proyek. |

## 2. Fase

- [x] **Fase −1 — Fondasi dokumen & guardrail** (16 Des 2026): `AGENTS.md`, `docs/*`, LICENSE MIT, SECURITY.md, CI, CodeQL, dependency review, zizmor, Dependabot, template PR, README + logo + FUNDING (Trakteer).
- [ ] **Fase 0 — Scaffold**
  - [x] `git init` (16 Des 2026), `.github/` di tempat
  - [x] Next 16.5.2, TS strict, App Router, Tailwind v4, `src/`, Cache Components
  - [x] `pnpm-workspace.yaml`: `minimumReleaseAge: 4320`, `allowBuilds` eksplisit (sharp, unrs-resolver ditolak); `packageManager` di `package.json`. Pengecualian umur hanya untuk `next@16.5.2` & paket `@next/*` (patch keamanan 15 Des)
  - [x] Vitest + coverage v8, threshold 90% (4 metrik); ESLint; Prettier. Playwright: config + smoke e2e ditulis, browser belum diunduh (`pnpm exec playwright install chromium`, oleh owner)
  - [x] Script `verify` (lint, typecheck, test:coverage, build) + husky pre-push → `pnpm verify`
  - [x] Env tervalidasi zod (`src/lib/env.ts`), `.env.example`
  - [x] Kode: `@neondatabase/serverless` di `src/lib/db/client.ts` (satu-satunya titik driver), runner migrasi `src/lib/db/migrate.ts` + `pnpm db:migrate`, `db/migrations/001_auth.sql`
  - [x] Mode mock + halaman masuk/dasbor pengurus + `001`–`002` migrasi + `db:seed` (D-21)
  - [x] Migrasi, seed, query, dan login mode database sudah diuji di Postgres sementara (PGlite, D-22)
  - [ ] Neon: project + branch dev dibuat owner, migrasi dijalankan, uji login nyata (opsional; satu-satunya yang belum teruji adalah driver Neon itu sendiri)
  - [x] Better Auth self-managed (D-15): email+password (pendaftaran publik ditutup), Google opsional, `twoFactor`, rate limit di DB. Adapter menerima Pool Neon (terverifikasi sampai tahap koneksi). Magic link menunggu penyedia email (§3 no. 8)
  - [ ] Strategi cache publik: pola sudah didokumentasikan (`spec.md` §5a); implementasi `use cache` + `cacheTag` bersama page builder (Fase 1). Anggaran kinerja dicek di CI saat beranda nyata ada
  - [ ] `src/lib/storage` (D-19) + job terjadwal
  - [x] Header/CSP (`src/lib/security/headers.ts`, `src/proxy.ts`)
  - [x] RBAC per cabang (`can()`, `authorize()`, `user_roles`) + audit log append-only (migrasi `003`, D-23)
  - [x] Design tokens + mesin tema/palet (6 preset, cek kontras WCAG AA di tes; override per cabang & kustom/logo belum)
  - [ ] Wizard awal 5 langkah (kerangka)
  - [ ] CI hijau di GitHub
- [ ] **Fase 1** — Gereja & cabang, **Minggu Ini**, Pertama kali datang + kartu tamu, kalender + `.ics`, halaman tambahan (builder sederhana, D-26), menu
  - [x] Minggu Ini: migrasi `004_weeks`, seam `src/lib/data/weeks.ts` (mock + DB), beranda publik Papan (`use cache` + tag `home`/`week:<cabang>`), Siapkan Minggu (`/admin/minggu`, simpan draf/terbit + audit), teks WA (salin + buka WhatsApp), mode tayang `/tayang`
  - [x] Pertama kali datang + kartu tamu: migrasi `005_guests` (+ `church_welcome`), `/pertama-kali`, antrean `/admin/tamu` (izin `guest.manage`), honeypot + batas laju per cabang tanpa menyimpan IP, hapus otomatis 12 bulan (fungsi siap, menunggu job terjadwal), tautan di beranda (D-30)
  - [x] Kalender + `.ics`: migrasi `006_events`, `/kalender` (60 hari, ter-cache tag `calendar`), `/kalender/ics` (semua atau `?id=`), `/admin/kalender` (izin `schedule.manage`, acara seluruh gereja hanya Admin), tautan di beranda (D-31)
  - [x] Halaman tambahan v1 (D-32): migrasi `007_pages`, 8 blok (`src/blocks/*`), 4 template, `/[slug]` ter-cache, menu situs, `/admin/halaman` + editor (tambah/naik/turun/sembunyikan/hapus bagian, draf, terbit, batal terbit, hapus), diuji manual di browser (mock)
  - [x] Wizard Siapkan Minggu (D-33): 5 langkah (ibadah, tema/ayat/pengkhotbah, lagu + ikut dari rumah, kabar jemaat, pratinjau HP + terbit), simpan tiap langkah, saran nama minggu gerejawi otomatis; formulir panjang tetap ada sebagai `?mode=lengkap`
  - [ ] Sisa Fase 1: tema per gereja/cabang + wizard awal (bagian Fase 0), E2E Playwright dijalankan
- [ ] **Fase 2** — Jemaat, rumah tangga, family tree, persetujuan, import CSV, laporan dasar
  - [x] Jemaat v1 (D-34): migrasi `008_members`, daftar keyset + cari, tambah/ubah, rumah tangga (alamat di rumah tangga), status cabang; `/admin/jemaat`
  - [x] Family tree + persetujuan v1 (D-35): migrasi `009_family`, `relationships` (parent_of/spouse_of) + `consents`, kartu keluarga (orang tua, pasangan, anak, saudara, kakek/nenek, cucu), tautkan/lepas, persetujuan per tujuan (catat/tarik, wali untuk anak)
  - [x] Import/ekspor CSV v1 (D-36): `/admin/jemaat/impor` (tempel/pilih berkas → Periksa dulu → Impor), `/admin/jemaat/ekspor` (Admin Gereja)
  - [x] Hak subjek data v1 (D-37): migrasi `010_member_erasure`, izin `member.erase`, unduh salinan data (JSON), anonimkan, hapus permanen di detail jemaat
  - [x] Laporan dasar v1 (D-38): `/admin/jemaat/laporan` — ringkasan, ulang tahun & pernikahan bulan ini, lansia 70+, usia katekisasi/sidi, anak belum dibaptis, rekap keluarga, pertumbuhan 5 tahun
  - [x] Pindah/arsip v1 (D-39): migrasi `011_member_archive`, arsipkan/pulihkan di detail jemaat, halaman `/admin/jemaat/arsip`, pindah/keluar/meninggal masuk laporan pertumbuhan
  - [x] Pohon keluarga v1 (D-40): `/admin/jemaat/[id]/pohon`, papan 3 generasi
  - [x] Lintas cabang v1 (D-41): pemilih cabang kerja Admin Gereja, daftarkan juga/pindahkan antar cabang, laporan gabungan, hapus/anonimkan berlaku di semua cabang
  - [ ] Sisa: persetujuan dipakai memfilter data publik
- [ ] **Fase 3** — PWA + push topik publik, renungan (+ Dengarkan, kartu ayat), pengumuman & kabar jemaat, minta didoakan, ikut dari rumah
- [ ] **Fase 4** — Penatalayanan: peran/tim, generator, tautan perangkat, konfirmasi/berhalangan/tukar, push personal
- [ ] **Fase 5** — Pengajuan layanan (form publik, alur status, update otomatis ke data jemaat)
- [ ] **Fase 6** — Warta sebagai keluaran Minggu Ini: halaman manual, cetak A5/A4, story 9:16
- [ ] **Fase 7** — Keuangan sederhana + konsolidasi cabang + halaman Keuangan & persembahan (ringkasan publik, QRIS maker-checker)
- [ ] **Fase 8** — Hardening PDP (checklist `security.md` §7), panduan instalasi non-teknis, data demo fiktif, rilis v1.0

## 3. Pertanyaan terbuka

1. Nama final & domain: "Lit Light" atau "Lit Light · Pelita"? Cek ketersediaan org/repo GitHub & domain.
2. ~~Denominasi target awal~~ → kharismatik/Pentakosta dulu (D-27).
3. Default ulang tahun & petugas di publik: opt-in (rekomendasi, aman PDP) vs opt-out.
4. Siapa 2–3 pengurus sepuh untuk uji kegunaan wizard Siapkan Minggu & halaman tambahan.
5. Arah visual: mockup v2 (https://claude.ai/artifact/DUQxhjRZYwn9NgpDkzTaab) — pilih beranda arah A "Papan" atau B "Lembar warta", dan setujui huruf angka papan, sebelum coding UI (`design.md` §7).
6. Penyimpanan file (D-19): R2, Vercel Blob, atau lainnya? Pertimbangkan biaya, lokasi data, dan kemudahan pasang non-teknis.
7. Hosting: pasang di Vercel Hobby atau Pro? Hobby dibatasi untuk penggunaan non-komersial/pribadi dan cron hanya harian (verifikasi ke Vercel sebelum panduan instalasi); push terjadwal butuh cron lebih rapat.
8. Penyedia email (magic link, undangan pengurus, pemulihan akun): SMTP sendiri, Resend, atau lainnya? Better Auth butuh pengirim email untuk magic link/verifikasi; sampai ada, login = email+password atau Google, dan akun dibuat server-side.

## 4. Known issues

- `package.json` memakai `"type": "module"`; `pnpm db:migrate` menjalankan TypeScript langsung lewat Node 26 (import lokal bertanda `.ts`).
- `next dev`/`next build` menulis blok "Next.js agent rules" ke `AGENTS.md` secara otomatis (dari paket Next); tidak berbahaya, ikut di-commit agar tree bersih.
- Waktu audit di dasbor ditampilkan WIB (`Asia/Jakarta`); disimpan UTC.
- ESLint dipin ke v9 (v10 dari scaffold tidak cocok dengan peer plugin eslint-config-next); `eslint@9` ditandai deprecated oleh npm — pantau, naik ke v10 saat plugin mendukung.
- Komponen klien `CopyButton`/`TayangPlayer` hanya tertutup sebagian oleh unit test (efek/handler); ditutup oleh E2E Playwright saat dijalankan. Total coverage tetap ≥90%.
- Navigasi "Siapkan Minggu" sementara satu formulir panjang (3 ibadah, 5 kabar); wizard bertahap + pratinjau HP menyusul.
- `/<slug>` yang tidak ada mengembalikan HTTP 200 dengan halaman 404 (notFound saat streaming di dalam Suspense, karena params dinamis tidak boleh dibaca di luarnya pada Cache Components); Next menambahkan `noindex`. Perbaiki bila perlu status 404 asli.
- Mode mock: rute (`route.ts`) dan halaman bisa memuat salinan modul terpisah di build produksi, jadi data yang dibuat saat demo (bukan data contoh) mungkin tidak terlihat oleh rute ekspor/unduh. Hanya mode mock; mode Postgres memakai satu basis data.
- Playwright browser belum terpasang; `pnpm e2e` belum pernah dijalankan.
- Klaim di `security.md` §5 tentang CVE `next/og` (CVE-2026-94545) dan fix 16.3.x belum terverifikasi ke sumber primer (rilis Des 2026 tidak memuat advisory `next/og`). Verifikasi sebelum dipakai sebagai dasar keputusan.
- Kuota Neon Functions/Object Storage tidak lagi relevan (Neon = DB saja). Neon Free: 1 GB/project, 100 CU-jam, transfer 5 GB/bulan, restore 6 jam (diverifikasi 16 Des 2026).

## 5. Log sesi

- 2026-12-16 — Riset (produk, PDP/PP 33/2026, QRIS, PWA, Neon, security 2026). Fondasi dokumen & guardrail dibuat dari spec v1 (project "Gado Gado" `gereja/lit-light-spec-v1.md`). Belum ada kode.
- 2026-12-16 — Audit docs vs riset terbaru: Next 16.5.2, pnpm 12, Node 26, MFA tidak ada di Managed Auth Neon → D-15…D-19; spec/security/AGENTS diselaraskan; `.github/` dipasang, `git init`, Node 26 + pnpm 12 terpasang di mesin owner.
- 2026-12-16 — Scaffold Fase 0 (Next 16.5.2, tooling, env, CSP hibrid D-20); `pnpm verify` hijau, coverage 100%. Sisa Fase 0 butuh project Neon dari owner.
- 2026-12-16 — Neon driver + runner migrasi + Better Auth self-managed (email+password tanpa sign-up publik, 2FA, Google opsional, rate limit DB) + `001_auth.sql` dengan tes anti-drift skema; coverage 100%. Belum diuji ke DB nyata (menunggu `DATABASE_URL`).
- 2026-12-16 — Mode mock/database (D-21): `USE_MOCK_DATA`, auth memori + akun demo, seam data gereja, halaman `/admin/masuk` + dasbor, proxy mengalihkan tanpa cookie sesi, migrasi 002 + `db:seed`; coverage 100%, diuji manual di browser.
- 2026-12-16 — Mode tes database sementara (D-22): PGlite + `*.int.test.ts` (migrasi, seed, profil gereja, skema auth, login nyata via Better Auth) + skrip `test:unit`/`test:db`; 64 tes, coverage 100%.
- 2026-12-17 — RBAC (`can`, `authorize`, `user_roles`) + audit log append-only (+ trigger), seam grants/audit mock & DB, login/logout/penolakan tercatat, dasbor menampilkan peran & aktivitas (Admin saja), akun demo Sekretaris; 98 tes, coverage 100%, diuji manual di browser.
- 2026-12-17 — Tema (6 preset + penjaga kontras) dan Minggu Ini v1 (D-29): migrasi `weeks`, beranda Papan ter-cache, Siapkan Minggu + terbit + teks WA, `/tayang`, izin `week.publish`; 163 tes, coverage 97%, `pnpm verify` hijau, smoke build mode mock.
- 2026-12-17 — Pertama kali datang + kartu tamu (D-30): `/pertama-kali`, `/admin/tamu`, migrasi 005, izin `guest.manage`, tes unit + PGlite, e2e ditulis (belum dijalankan).
- 2026-12-17 — Kalender + .ics (D-31): `/kalender`, `/kalender/ics`, `/admin/kalender`, migrasi 006, tes unit + PGlite; 227 tes, coverage 98%.
- 2026-12-17 — Halaman tambahan v1 (D-32): blok, template, `/[slug]`, menu, editor admin, migrasi 007; 280+ tes, diuji di browser (tambah blok, terbit tertahan bila belum lengkap, terbit memperbarui halaman publik).
- 2026-12-17 — Lintas cabang (D-41): pemilih cabang, daftarkan/pindahkan, laporan gabungan; 483 tes, coverage 98%, dicoba di browser.
- 2026-12-17 — Pohon keluarga (D-40): papan 3 generasi per jemaat; 458 tes, coverage 98%, dicoba di browser.
- 2026-12-17 — Pindah/arsip jemaat (D-39): migrasi 011, arsipkan/pulihkan, halaman Arsip, pertumbuhan pindah/meninggal; 454 tes, coverage 98%, dicoba di browser.
- 2026-12-17 — Laporan dasar jemaat (D-38): halaman `/admin/jemaat/laporan`, 441 tes, coverage 98%, dicoba di browser.
- 2026-12-17 — Hak subjek data (D-37): migrasi 010, anonimkan/hapus/unduh data satu jemaat; 432 tes, coverage 98%, dicoba di browser. Id contoh mock dibuat stabil; timeout tes integrasi dilonggarkan (PGlite paralel).
- 2026-12-17 — Impor/ekspor CSV (D-36): parser CSV, dry run + impor, rute ekspor ber-audit; 408 tes, coverage 98%, dicoba di browser (periksa, impor, duplikat, galat per baris, unduh ekspor).
- 2026-12-17 — Keluarga + persetujuan (D-35): migrasi 009, seam `family`, kartu keluarga & persetujuan di detail jemaat; 378 tes, coverage 98%, dicoba di browser (wali anak, lingkaran ditolak, catat/tarik).
- 2026-12-17 — Jemaat v1 (D-34): migrasi 008, seam `members`, daftar/cari/tambah/ubah di `/admin/jemaat`; 342 tes, coverage 98%, dicoba di browser (cari tanpa URL, tanggal fiktif ditolak, tambah + rumah tangga baru, ubah).
- 2026-12-17 — Wizard Siapkan Minggu (D-33): 5 langkah + pratinjau HP + saran nama minggu gerejawi; 305 tes, coverage 98%, dijalankan penuh di browser (isi, lanjut, pratinjau, terbit, teks WA).
- 2026-12-16 — README diperbarui (bagian dukungan via Trakteer), logo pelita + social preview di `assets/brand/`, `github-setup/FUNDING.yml`.
- 2026-12-17 — Mockup desain v1 (8 artboard, palet Pelita) dibuat & disinkronkan dengan kode/progress; `design.md` §7 diperbarui. Kode tidak diubah.
- 2026-12-17 — Riset UI ulang (skill ui-researcher): situs gereja besar/kecil, persona, anti-generik → D-24…D-28; spec v2 (§4.0 Minggu Ini, §4.7 Keuangan & persembahan, §4.11–4.16), design (identitas papan warta, persona, alur), security (T8 spam judi, T9 doa & tamu). Mockup v2 di kanvas (beranda A/B + 6 layar baru).
